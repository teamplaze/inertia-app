import { createClient } from '@supabase/supabase-js'
import { createOrUpdateContact, sendEvent } from '@/lib/loops'
import { createKitClient } from '@/lib/kit'

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
)

export type Artist = 'babatunde' | 'goldsteps'

export type CampaignStatus = 'prospect' | 'cart_abandon' | 'waitlist' | 'buyer'

// Maps a projects.id to the KIT account that owns that artist's audience.
export const PROJECT_ARTIST_MAP: Record<number, Artist> = {
  2: 'babatunde',
  4: 'goldsteps',
}

export function getArtistForProject(
  projectId: number | string | null | undefined
): Artist | null {
  if (projectId == null) return null
  return PROJECT_ARTIST_MAP[Number(projectId)] ?? null
}

// Splits a full name into first_name/last_name on the first space, e.g.
// "John Michael Smith" -> { first_name: "John", last_name: "Michael Smith" }.
// A single name (no space) goes entirely into first_name. Null/empty input
// returns an empty object so callers can spread it in without sending KIT
// empty-string fields.
export function splitFullName(fullName?: string | null): { first_name?: string; last_name?: string } {
  const trimmed = fullName?.trim()
  if (!trimmed) return {}
  const spaceIndex = trimmed.indexOf(' ')
  if (spaceIndex === -1) return { first_name: trimmed }
  return {
    first_name: trimmed.slice(0, spaceIndex),
    last_name: trimmed.slice(spaceIndex + 1).trim(),
  }
}

function getArtistKitApiKey(artist: Artist): string {
  const envVar = ARTIST_KIT_CONFIG[artist].apiKeyEnv
  const key = process.env[envVar]
  if (!key) throw new Error(`Missing KIT API key env var "${envVar}" for artist "${artist}"`)
  return key
}

type KitClient = ReturnType<typeof createKitClient>

// The only way this module gets a KIT client. When the artist's KIT is
// disabled (kitEnabled: false) it logs at info level and returns
// `disabledValue` without building a client or reading the API key env var,
// so a disabled artist's key can be removed from the environment safely.
// KIT errors still propagate to the caller's own safe()/try-catch.
async function withKit<T>(
  artist: Artist,
  op: string,
  disabledValue: T,
  fn: (kit: KitClient) => Promise<T>
): Promise<T> {
  if (!ARTIST_KIT_CONFIG[artist].kitEnabled) {
    console.info(`[emailSync] KIT disabled for ${artist} — skipping ${op}`)
    return disabledValue
  }
  return fn(createKitClient(getArtistKitApiKey(artist)))
}

type TagKey =
  | 'interest'
  | 'waitlist'
  | 'buyer'
  | 'buyer_wave_1'
  | 'buyer_wave_2'
  | 'buyer_wave_3'
  | 'nonbuyer_wave_1'
  | 'nonbuyer_wave_2'
  | 'do_not_promote'
  | 'profile_completed'
  | 'discord_joined'

// ARTIST ONBOARDING: When adding a new artist, add a new entry here with
// their KIT API key env var and all tag IDs.
// Tag IDs are found in KIT by clicking a tag and reading the numeric ID
// from the URL.
// Set -1 for any tag not yet configured — calls will be skipped with a
// console.warn until real IDs are provided.
// kitEnabled: false turns off every KIT call for that artist (Loops sync is
// unaffected) and makes its API key env var optional.
const ARTIST_KIT_CONFIG: Record<
  Artist,
  { apiKeyEnv: string; kitEnabled: boolean; tags: Record<TagKey, number> }
> = {
  babatunde: {
    apiKeyEnv: 'KIT_API_KEY_BABATUNDE',
    kitEnabled: true,
    tags: {
      interest: 20992410,
      waitlist: 20992414,
      buyer: 20992412,
      buyer_wave_1: 20992416,
      buyer_wave_2: 20992417,
      buyer_wave_3: 20992418,
      nonbuyer_wave_1: 20992421,
      nonbuyer_wave_2: 20992422,
      do_not_promote: 20992432,
      profile_completed: 20992430,
      discord_joined: 20992431,
    },
  },
  goldsteps: {
    apiKeyEnv: 'KIT_API_KEY_GOLDSTEPS',
    // Gold Steps project closed and KIT account disabled (Nov 2026).
    kitEnabled: false,
    tags: {
      interest: 21129517,
      waitlist: 21129552,
      buyer: 21129550,
      buyer_wave_1: 21129553,
      buyer_wave_2: 21129554,
      buyer_wave_3: 21129556,
      nonbuyer_wave_1: 21129557,
      nonbuyer_wave_2: 21129558,
      do_not_promote: 21129599,
      profile_completed: 21129597,
      discord_joined: 21129598,
    },
  },
}

// Email marketing sync must never block the user-facing action it's
// attached to — every call in this module logs failures instead of throwing.
async function safe(label: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn()
  } catch (err) {
    console.error(`[emailSync] ${label} failed:`, err instanceof Error ? err.message : err)
  }
}

type LoopsContactProperties = Record<string, string | number | boolean> & {
  campaignStatus?: CampaignStatus
}

export function safeLoopsContact(
  email: string,
  properties: LoopsContactProperties,
  userId?: string
): Promise<void> {
  return safe('loops.createOrUpdateContact', () =>
    createOrUpdateContact(email, properties, userId)
  )
}

export function safeLoopsEvent(
  email: string,
  eventName: string,
  eventProperties?: Record<string, string | number | boolean>
): Promise<void> {
  return safe('loops.sendEvent', () => sendEvent(email, eventName, eventProperties))
}

// Upserts a KIT subscriber; returns the subscriber ID, or null if the call failed.
export async function safeKitUpsert(
  artist: Artist,
  email: string,
  fields?: Record<string, string | number | boolean>,
  userId?: string
): Promise<number | null> {
  try {
    return await withKit<number | null>(artist, 'upsertSubscriber', null, kit =>
      kit.upsertSubscriber(email, fields, userId)
    )
  } catch (err) {
    console.error(
      `[emailSync] kit.upsertSubscriber (${artist}) failed:`,
      err instanceof Error ? err.message : err
    )
    return null
  }
}

export async function safeKitApplyTag(
  artist: Artist,
  subscriberId: number,
  tagKey: TagKey
): Promise<void> {
  const tagId = ARTIST_KIT_CONFIG[artist].tags[tagKey]
  if (tagId < 0) {
    console.warn(
      `[emailSync] Skipping applyTag "${tagKey}" for ${artist} — placeholder tag ID not configured.`
    )
    return
  }
  await safe(`kit.applyTag(${tagKey})`, () =>
    withKit(artist, `applyTag(${tagKey})`, undefined, kit => kit.applyTag(subscriberId, tagId))
  )
}

export async function safeKitRemoveTag(
  artist: Artist,
  subscriberId: number,
  tagKey: TagKey
): Promise<void> {
  const tagId = ARTIST_KIT_CONFIG[artist].tags[tagKey]
  if (tagId < 0) {
    console.warn(
      `[emailSync] Skipping removeTag "${tagKey}" for ${artist} — placeholder tag ID not configured.`
    )
    return
  }
  await safe(`kit.removeTag(${tagKey})`, () =>
    withKit(artist, `removeTag(${tagKey})`, undefined, kit => kit.removeTag(subscriberId, tagId))
  )
}

export async function safeKitUpdateCustomField(
  artist: Artist,
  subscriberId: number,
  email: string,
  field: string,
  value: string | number | boolean
): Promise<void> {
  await safe(`kit.updateCustomField(${field})`, () =>
    withKit(artist, `updateCustomField(${field})`, undefined, kit =>
      kit.updateCustomField(subscriberId, email, field, value)
    )
  )
}

// Returns the tier's name, or null. Null means EITHER there is no tierId
// (a donation) OR the tier lookup failed (logged here). The two cases are
// told apart by tierId, not by this return value — see decideBuyerTierTag.
export async function resolveTierName(tierId: number | string | null): Promise<string | null> {
  if (!tierId) return null
  try {
    const { data: tier, error } = await supabaseAdmin
      .from('tiers')
      .select('name')
      .eq('id', tierId)
      .maybeSingle()
    if (error || !tier?.name) {
      console.warn(
        `[emailSync] resolveTierName: tier ${tierId} not found${error ? ` (${error.message})` : ''} — skipping buyer tier tag.`
      )
      return null
    }
    return tier.name
  } catch (err) {
    console.warn(
      `[emailSync] resolveTierName: lookup for tier ${tierId} failed — skipping buyer tier tag.`,
      err instanceof Error ? err.message : err
    )
    return null
  }
}

export const BUYER_TAG_PREFIX = 'inertia_buyer_'
export const DONATION_TAG_NAME = 'inertia_donation'

// Pure, no network. Tier purchase -> "inertia_buyer_" + slug(tier name);
// donation (null) -> "inertia_donation". Tiers sharing a name share the tag.
// e.g. "Act 6" -> inertia_buyer_act_6, "Heaux Hopera Package" -> inertia_buyer_heaux_hopera_package
export function buyerTagName(tierName: string | null): string {
  if (tierName == null) return DONATION_TAG_NAME
  const slug = tierName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
  return `${BUYER_TAG_PREFIX}${slug}`
}

export type BuyerTierTagDecision = { tagName: string } | { skipReason: string }

// Pure, no network. Decides which purchase tag (if any) to apply:
// - no tierId (donation)          -> inertia_donation
// - tierId but no tier name       -> skip (lookup failed; never tag a buyer as a donor)
// - tier name with no [a-z0-9]    -> skip
// - otherwise                     -> buyerTagName(tierName)
export function decideBuyerTierTag(
  tierId: number | string | null | undefined,
  tierName: string | null
): BuyerTierTagDecision {
  if (!tierId) return { tagName: DONATION_TAG_NAME }
  if (tierName == null) {
    return { skipReason: `tier ${tierId} has no resolved name (lookup failed)` }
  }
  const tagName = buyerTagName(tierName)
  if (tagName === BUYER_TAG_PREFIX) {
    return { skipReason: `tier name "${tierName}" has no letters or digits` }
  }
  return { tagName }
}

// Tag IDs resolved this process lifetime, keyed `${artist}:${lowercased name}`
// (KIT matches tag names case-insensitively). Only successful lookups are cached.
const tagIdCache = new Map<string, number>()

// Get-or-create a KIT tag by name and return its ID, or null when the
// artist's KIT is disabled. Throws on KIT failure; safeKitApplyBuyerTierTag
// catches and logs it.
export async function getOrCreateTagId(artist: Artist, tagName: string): Promise<number | null> {
  const cacheKey = `${artist}:${tagName.toLowerCase()}`
  const cached = tagIdCache.get(cacheKey)
  if (cached != null) return cached
  const tag = await withKit<{ id: number; name: string } | null>(
    artist,
    `createTag(${tagName})`,
    null,
    kit => kit.createTag(tagName)
  )
  if (!tag) return null
  tagIdCache.set(cacheKey, tag.id)
  return tag.id
}

// Applies a raw KIT tag ID (for tags created at runtime, which have no TagKey).
export async function safeKitApplyTagId(
  artist: Artist,
  subscriberId: number,
  tagId: number
): Promise<void> {
  await safe(`kit.applyTagId(${tagId})`, () =>
    withKit(artist, `applyTagId(${tagId})`, undefined, kit => kit.applyTag(subscriberId, tagId))
  )
}

// Applies the per-tier buyer tag, or the donation tag when there's no tierId,
// creating the tag in KIT first if it doesn't exist. Never throws: a failure
// here is logged and leaves the rest of the purchase sync (incl. the general
// `buyer` tag) unaffected.
export async function safeKitApplyBuyerTierTag(
  artist: Artist,
  subscriberId: number,
  tierId: number | string | null | undefined,
  tierName: string | null
): Promise<void> {
  const decision = decideBuyerTierTag(tierId, tierName)
  if ('skipReason' in decision) {
    console.warn(`[emailSync] Skipping buyer tier tag: ${decision.skipReason}.`)
    return
  }
  const { tagName } = decision
  let tagId: number | null
  try {
    tagId = await getOrCreateTagId(artist, tagName)
    if (tagId == null) return // KIT disabled for this artist (already logged)
  } catch (err) {
    console.error(
      `[emailSync] kit.getOrCreateTag(${tagName}) (${artist}) failed — buyer tier tag not applied:`,
      err instanceof Error ? err.message : err
    )
    return
  }
  await safeKitApplyTagId(artist, subscriberId, tagId)
}
