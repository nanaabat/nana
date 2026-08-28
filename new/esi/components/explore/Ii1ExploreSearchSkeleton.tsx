export function Ii1ExploreSearchSkeleton() {
  return (
    <section className="ii1-search ii1-search--bleed" aria-label="Search" aria-busy="true">
      <div className="ii1-search__header">
        <div className="ii1-search__bar ii1-search__bar--world ii1-search__bar--skeleton" aria-hidden />
      </div>
      <div className="ii1-search__stage">
        <div className="ii1-search__grid" aria-hidden>
          {Array.from({ length: 6 }, (_, row) => (
            <div key={row} className="ii1-search__grid-row">
              {Array.from({ length: 3 }, (_, cell) => (
                <div key={cell} className="ii1-search__cell">
                  <div className="ii1-search__tile ii1-search__tile--skeleton" />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
