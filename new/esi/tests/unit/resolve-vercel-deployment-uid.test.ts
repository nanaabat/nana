import { describe, expect, it } from "vitest";
import {
  deploymentCommitSha,
  pickReadyDeployment,
} from "../../scripts/resolve-vercel-deployment-uid.mjs";

const older = {
  uid: "dpl_old",
  url: "esi-main-old.vercel.app",
  readyState: "READY",
  meta: { githubCommitSha: "aaa" },
};
const newerBuilding = {
  uid: "dpl_new",
  url: "esi-main-new.vercel.app",
  readyState: "BUILDING",
  meta: { githubCommitSha: "bbb" },
};
const newerReady = {
  uid: "dpl_new",
  url: "esi-main-new.vercel.app",
  readyState: "READY",
  meta: { githubCommitSha: "bbb" },
};

describe("promote deployment picker", () => {
  it("reads the commit stamped by the Vercel CLI", () => {
    expect(deploymentCommitSha({ meta: { githubCommitSha: "AbC" } })).toBe("abc");
    expect(deploymentCommitSha({ meta: { gitCommitSha: "Def" } })).toBe("def");
    expect(deploymentCommitSha({})).toBe("");
  });

  it("without a sha, keeps the newest READY row", () => {
    expect(pickReadyDeployment([newerBuilding, older], "")?.uid).toBe("dpl_old");
  });

  it("with a sha, ignores an older READY build", () => {
    expect(pickReadyDeployment([older, newerBuilding], "bbb")).toBeNull();
    expect(pickReadyDeployment([older, newerReady], "BBB")?.uid).toBe("dpl_new");
  });
});
