export function Brand({ size = "lg" }: { size?: "lg" | "sm" }) {
  return (
    <div className={`brand brand-${size}`}>
      <div className="brand-name">Sitara</div>
      <div className="brand-by">by Winnie</div>
    </div>
  );
}
