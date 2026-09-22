import "../workspace.css";
import "../time-machine-chrono.css";
import "./demo.css";

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="esi-demo-root">
      <div className="esi-workspace__ambient" aria-hidden />
      {children}
    </div>
  );
}
