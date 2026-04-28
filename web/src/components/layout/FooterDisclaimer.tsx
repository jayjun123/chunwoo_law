export function FooterDisclaimer() {
  return (
    <footer className="shrink-0 border-t border-borderline bg-[var(--bg-card)] py-3 dark:border-slate-800">
      <div className="mx-auto max-w-[1600px] px-4 lg:px-6">
        <p className="text-center text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
          본 서비스는 국가법령정보 등{" "}
          <strong className="font-semibold text-slate-800 dark:text-slate-300">
            공식 데이터 기반 검색 보조
          </strong>
          도구입니다. 법률 자문이나 최종 해석을 제공하지 않습니다.
        </p>
      </div>
    </footer>
  );
}
