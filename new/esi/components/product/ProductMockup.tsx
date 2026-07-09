import type { ProductMockupId } from "@/lib/product/product-pages";

type Props = {
  id: ProductMockupId;
  className?: string;
};

function WindowChrome({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="esi-product-mock__chrome">
      <div className="esi-product-mock__titlebar">
        <span className="esi-product-mock__dots" aria-hidden>
          <i />
          <i />
          <i />
        </span>
        <span className="esi-product-mock__title">{title}</span>
      </div>
      <div className="esi-product-mock__body">{children}</div>
    </div>
  );
}

function TimelineRows({ n = 4 }: { n?: number }) {
  return (
    <div className="esi-product-mock__rows">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="esi-product-mock__row">
          <span className="esi-product-mock__dot" />
          <span className="esi-product-mock__bar" style={{ width: `${72 - i * 12}%` }} />
        </div>
      ))}
    </div>
  );
}

function Dial() {
  return (
    <div className="esi-product-mock__dial">
      <span className="esi-product-mock__dial-hub" />
      <span className="esi-product-mock__dial-arm" />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="esi-product-mock__dial-tick" style={{ ["--i" as string]: i }} />
      ))}
    </div>
  );
}

function BranchTree() {
  return (
    <div className="esi-product-mock__branch">
      <div className="esi-product-mock__branch-trunk" />
      <div className="esi-product-mock__branch-arm esi-product-mock__branch-arm--a" />
      <div className="esi-product-mock__branch-arm esi-product-mock__branch-arm--b" />
      <span className="esi-product-mock__pill">main</span>
      <span className="esi-product-mock__pill esi-product-mock__pill--alt">explore</span>
    </div>
  );
}

function renderMock(id: ProductMockupId) {
  switch (id) {
    case "echo-hero":
      return (
        <WindowChrome title="ECHO · History">
          <TimelineRows n={5} />
        </WindowChrome>
      );
    case "echo-rhino":
    case "echo-connect":
      return (
        <WindowChrome title="Echo · Connect">
          <div className="esi-product-mock__stack">
            <span className="esi-product-mock__pill">OooConnect</span>
            <TimelineRows n={3} />
          </div>
        </WindowChrome>
      );
    case "echo-studio":
    case "echo-timeline":
      return (
        <WindowChrome title="Studio · Chronicle">
          <Dial />
        </WindowChrome>
      );
    case "echo-desk":
      return (
        <WindowChrome title="Esi desk">
          <TimelineRows n={3} />
        </WindowChrome>
      );
    case "echo-restore":
      return (
        <WindowChrome title="Time Machine">
          <div className="esi-product-mock__stack">
            <Dial />
            <span className="esi-product-mock__pill">Restore</span>
          </div>
        </WindowChrome>
      );
    case "orwrd-hero":
    case "orwrd-lineage":
    case "orwrd-inherit":
      return (
        <WindowChrome title="ORWRD · Inherit">
          <BranchTree />
        </WindowChrome>
      );
    case "orwrd-rejoin":
    case "orwrd-merge":
      return (
        <WindowChrome title="ORWRD · Rejoin">
          <BranchTree />
        </WindowChrome>
      );
    case "orwrd-fork":
    case "orwrd-license":
      return (
        <WindowChrome title="ORWRD · Fork">
          <div className="esi-product-mock__stack">
            <BranchTree />
            <span className="esi-product-mock__pill">License</span>
          </div>
        </WindowChrome>
      );
    case "tinum-hero":
    case "tinum-scrub":
    case "tinum-web":
      return (
        <WindowChrome title="TINUM · Dial">
          <Dial />
        </WindowChrome>
      );
    case "tinum-compare":
      return (
        <WindowChrome title="TINUM · Compare">
          <div className="esi-product-mock__split">
            <TimelineRows n={3} />
            <TimelineRows n={3} />
          </div>
        </WindowChrome>
      );
    case "tinum-phases":
      return (
        <WindowChrome title="TINUM · Phases">
          <div className="esi-product-mock__pills">
            <span className="esi-product-mock__pill">Sketch</span>
            <span className="esi-product-mock__pill">Build</span>
            <span className="esi-product-mock__pill">Refine</span>
            <span className="esi-product-mock__pill esi-product-mock__pill--alt">Launch</span>
          </div>
        </WindowChrome>
      );
    case "tinum-desk":
    case "tinum-restore":
      return (
        <WindowChrome title="TINUM · Restore">
          <Dial />
        </WindowChrome>
      );
    case "enterprise-hero":
    case "enterprise-org":
      return (
        <WindowChrome title="ENTERPRISE · Org Chronicle">
          <div className="esi-product-mock__stack">
            <div className="esi-product-mock__pills">
              <span className="esi-product-mock__pill">Studio A</span>
              <span className="esi-product-mock__pill">Studio B</span>
              <span className="esi-product-mock__pill esi-product-mock__pill--alt">Campus</span>
            </div>
            <TimelineRows n={4} />
          </div>
        </WindowChrome>
      );
    case "enterprise-sso":
      return (
        <WindowChrome title="ENTERPRISE · SSO">
          <div className="esi-product-mock__stack">
            <span className="esi-product-mock__pill">SAML / SSO</span>
            <TimelineRows n={2} />
          </div>
        </WindowChrome>
      );
    case "enterprise-security":
      return (
        <WindowChrome title="ENTERPRISE · Security">
          <div className="esi-product-mock__stack">
            <span className="esi-product-mock__pill">Audit</span>
            <span className="esi-product-mock__pill esi-product-mock__pill--alt">DPA</span>
            <TimelineRows n={3} />
          </div>
        </WindowChrome>
      );
    case "enterprise-support":
      return (
        <WindowChrome title="ENTERPRISE · Support">
          <div className="esi-product-mock__stack">
            <span className="esi-product-mock__pill">Dedicated</span>
            <TimelineRows n={2} />
          </div>
        </WindowChrome>
      );
    default:
      return (
        <WindowChrome title="Esi">
          <TimelineRows n={3} />
        </WindowChrome>
      );
  }
}

export function ProductMockup({ id, className }: Props) {
  return (
    <div className={`esi-product-mock${className ? ` ${className}` : ""}`} data-mock={id} aria-hidden>
      {renderMock(id)}
    </div>
  );
}
