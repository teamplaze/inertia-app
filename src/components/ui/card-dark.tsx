import { Card } from "./card";

// The base Card already carries the standard dark surface, border and radius.
export function DarkCard({ className, ...props }: React.ComponentProps<typeof Card>) {
  return <Card className={className} {...props} />;
}
