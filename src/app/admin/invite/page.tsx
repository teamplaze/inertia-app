"use client";

import { useState, useEffect, useRef, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DarkCard } from "@/components/ui/card-dark";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
// Using relative import to ensure build stability
import { createClient } from "../../../lib/supabase/client";

type Project = {
  id: number;
  project_title: string;
  artist_name: string; // Added artist_name to type
};

const labelClass = "font-heading font-medium text-[14px] leading-[1.2] text-white";
const helperClass = "font-body font-normal text-[14px] leading-[1.5] text-[var(--color-text-300)]";
const errorClass = "font-body font-normal text-[14px] leading-[1.5] text-[#ff8383]";

export default function AdminInvitePage() {
  const [email, setEmail] = useState("");
  const [projectId, setProjectId] = useState<string>("");
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsFailed, setProjectsFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; general?: string }>({});
  const [invite, setInvite] = useState<{ link: string; email: string } | null>(null);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "failed">("idle");
  const copyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const supabase = createClient();

  useEffect(() => {
    const fetchProjects = async () => {
      // Fetch all projects. We don't filter for orphans anymore because
      // multiple people can now be invited to the same project.
      const { data, error } = await supabase
        .from('projects')
        .select('id, project_title, artist_name') // Fetch artist_name as well
        .order('created_at', { ascending: false });
      
      if (data) setProjects(data);
      if (error) {
        console.error("Error fetching projects:", error);
        setProjectsFailed(true);
      }
    };
    fetchProjects();
  }, [supabase]);

  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const validate = () => {
    const newErrors: typeof errors = {};
    if (!email.trim()) newErrors.email = "Email is required";
    else if (!/^\S+@\S+\.\S+$/.test(email)) newErrors.email = "Enter a valid email address";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleGenerate = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    setLoading(true);

    try {
      const res = await fetch('/api/admin/invite', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
            email, 
            projectId: projectId ? parseInt(projectId) : null 
        })
      });

      // A crashed or timed-out request may not return JSON
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.link) {
        throw new Error(data.error || "Failed to generate invite");
      }

      setInvite({ link: data.link, email });
    } catch (err) {
      console.error(err);
      setErrors({ general: err instanceof Error ? err.message : "Failed to generate invite" });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = async () => {
    if (!invite) return;
    clearTimeout(copyTimer.current);
    try {
      await navigator.clipboard.writeText(invite.link);
      setCopyStatus("copied");
      copyTimer.current = setTimeout(() => setCopyStatus("idle"), 2000);
    } catch (err) {
      console.error(err);
      setCopyStatus("failed");
    }
  };

  const reset = () => {
    clearTimeout(copyTimer.current);
    setCopyStatus("idle");
    setEmail("");
    setProjectId("");
    setErrors({});
    setInvite(null);
  };

  return (
    <DarkCard className="w-full max-w-[560px] mx-auto p-[var(--spacing-5)] md:p-[var(--spacing-8)]">
      <div className="flex flex-col gap-[var(--spacing-2)]">
        <h1 className="font-heading font-medium text-[32px] leading-[1.2] text-white">
          Generate artist invite
        </h1>
        <p className="font-body font-normal text-[18px] leading-[1.5] text-[var(--color-text-200)]">
          Create a secure, one-time signup link for a new artist and link them to a project team.
        </p>
      </div>

      {invite ? (
        <div className="flex flex-col gap-[var(--spacing-5)]">
          <div
            role="status"
            className="flex items-start gap-[var(--spacing-3)] p-[var(--spacing-4)] rounded-[4px] w-full"
            style={{
              background: 'rgba(62,149,142,0.15)',
              border: '1px solid var(--color-bg-teal)',
            }}
          >
            <span
              className="material-symbols-rounded text-[24px] leading-none shrink-0"
              style={{ color: 'var(--color-bg-teal)' }}
              aria-hidden="true"
            >
              check_circle
            </span>
            <p className="min-w-0 [overflow-wrap:anywhere] font-body font-normal text-[18px] leading-[1.5] text-white">
              Invite link created for {invite.email}
            </p>
          </div>

          <div className="flex flex-col gap-[var(--spacing-2)]">
            <label htmlFor="inviteLink" className={labelClass}>
              Invite link
            </label>
            <div className="flex flex-col md:flex-row gap-[var(--spacing-3)]">
              <Input
                id="inviteLink"
                type="text"
                value={invite.link}
                readOnly
                onFocus={(e) => e.target.select()}
                aria-describedby="inviteLink-help"
                className="text-white"
              />
              <Button
                type="button"
                variant="primary"
                onClick={copyToClipboard}
                className="shrink-0 whitespace-nowrap"
              >
                <span aria-live="polite">{copyStatus === "copied" ? "Copied" : "Copy link"}</span>
              </Button>
            </div>
            {copyStatus === "failed" && (
              <p role="alert" className={errorClass}>
                Couldn&apos;t copy the link. Select it above and copy it by hand.
              </p>
            )}
            <p id="inviteLink-help" className={helperClass}>
              Valid for 7 days. The artist must sign up with this email address.
            </p>
          </div>

          <Button type="button" variant="border" onClick={reset} className="w-full">
            Create another invite
          </Button>
        </div>
      ) : (
        <form onSubmit={handleGenerate} noValidate className="flex flex-col gap-[var(--spacing-5)]">
          <div className="flex flex-col gap-[var(--spacing-2)]">
            <label htmlFor="email" className={labelClass}>
              Artist email <span className="text-[#ff8383]">*</span>
            </label>
            <Input
              id="email"
              type="email"
              placeholder="artist@example.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrors((p) => ({ ...p, email: undefined }));
              }}
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "email-error" : undefined}
            />
            {errors.email && (
              <p id="email-error" className={errorClass}>
                {errors.email}
              </p>
            )}
          </div>

          <div className="flex flex-col gap-[var(--spacing-2)]">
            <label htmlFor="project" className={labelClass}>
              Link to project (optional)
            </label>
            <Select onValueChange={setProjectId} value={projectId}>
              <SelectTrigger id="project" aria-describedby="project-help">
                <SelectValue placeholder="Select a project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((p) => (
                  <SelectItem key={p.id} value={p.id.toString()}>
                    {p.artist_name} - {p.project_title}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {projectsFailed ? (
              <p id="project-help" className={errorClass}>
                Couldn&apos;t load projects. Refresh before sending an invite that needs one.
              </p>
            ) : (
              <p id="project-help" className={helperClass}>
                The user will be added as a member of this project.
              </p>
            )}
          </div>

          {errors.general && (
            <p role="alert" className={`${errorClass} text-center`}>
              {errors.general}
            </p>
          )}

          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={loading}>
            {loading ? "Generating..." : "Generate invite link"}
          </Button>
        </form>
      )}
    </DarkCard>
  );
}
