/**
 * Re-mounted by Next on every navigation, unlike the layout around it, which
 * is what lets each page fade in. The header and footer live in the layout and
 * stay put.
 */
export default function StorefrontTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div className="page-in">{children}</div>;
}
