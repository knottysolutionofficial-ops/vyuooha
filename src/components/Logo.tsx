/** Orange on transparent, so only place it on a dark background. */
export function Logo({ width }: { width: number }) {
  return (
    <img
      src="/img/logo-light.png"
      alt="Vyuooha Tattoo Studio"
      width={width}
      height={Math.round((width * 180) / 467)}
    />
  );
}
