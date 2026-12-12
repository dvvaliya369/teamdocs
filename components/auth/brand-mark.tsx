export function BrandMark() {
  return (
    <div className="flex items-center gap-2.5">
      <span
        aria-hidden="true"
        className="grid size-8 place-items-center rounded-[7px] bg-ink text-[11px] font-semibold tracking-[0.04em] text-white"
      >
        TD
      </span>
      <span className="text-[15px] font-semibold tracking-[-0.01em] text-ink">
        TeamDocs
      </span>
    </div>
  );
}
