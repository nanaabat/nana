/* global module */
/**
 * Vault and sheet identity for Doud Illustrator.
 *
 * A sheet is the .ai filename (Time Machine lists it under the vault).
 * A vault is either the one this file is already initialized to, or one
 * the person picks from their Esi list, or a new vault.
 * Pure: no DOM, no ExtendScript, no network.
 */
(function (root) {
  "use strict";

  var NEW_VAULT = "__new__";

  /** Filename only. Adds .ai when Illustrator omitted the extension. */
  function sheetKeyFromName(name) {
    var base = String(name || "")
      .trim()
      .replace(/\\/g, "/");
    var slash = base.lastIndexOf("/");
    if (slash >= 0) base = base.slice(slash + 1);
    if (!base || /^unsaved:/i.test(base)) return "";
    if (!/\.[a-z0-9]{1,8}$/i.test(base)) base += ".ai";
    return base;
  }

  /**
   * Decide which vault Connect should use.
   * input: { anchorVaultId, selectedKey, linked, requireChoice }
   * mode: anchor | pick | fresh | need_pick
   */
  function resolveVaultChoice(input) {
    input = input || {};
    var anchor = input.anchorVaultId ? String(input.anchorVaultId) : "";
    var selected = input.selectedKey == null ? "" : String(input.selectedKey);
    var linked = input.linked instanceof Array ? input.linked : [];

    function find(id) {
      for (var i = 0; i < linked.length; i++) {
        if (linked[i] && String(linked[i].vault_id) === id) return linked[i];
      }
      return null;
    }

    if (selected === NEW_VAULT) {
      return { mode: "fresh", vaultId: null, title: null };
    }

    if (selected) {
      var hit = find(selected);
      return {
        mode: "pick",
        vaultId: selected,
        title: hit && hit.title ? hit.title : null,
        esi_project_id: hit && hit.esi_project_id ? hit.esi_project_id : null,
        esi_project_url: hit && hit.esi_project_url ? hit.esi_project_url : null,
        membership_role: hit && hit.membership_role ? hit.membership_role : null,
        working_branch: hit && hit.working_branch ? hit.working_branch : null,
        timeline_id: hit && hit.timeline_id ? hit.timeline_id : null,
      };
    }

    if (anchor) {
      return { mode: "anchor", vaultId: anchor, title: null };
    }

    if (input.requireChoice && linked.length) {
      return { mode: "need_pick", vaultId: null, title: null };
    }

    return { mode: "fresh", vaultId: null, title: null };
  }

  function selfTest() {
    var errors = [];
    function expect(cond, msg) {
      if (!cond) errors.push(msg);
    }
    expect(sheetKeyFromName("poster.ai") === "poster.ai", "keeps .ai name");
    expect(sheetKeyFromName("C:/art/poster.ai") === "poster.ai", "basename only");
    expect(sheetKeyFromName("Untitled-1") === "Untitled-1.ai", "adds .ai");
    expect(sheetKeyFromName("unsaved:x") === "", "unsaved key is not a sheet");
    expect(sheetKeyFromName("") === "", "empty name is not a sheet");

    var linked = [
      {
        vault_id: "v1",
        title: "Studio",
        esi_project_id: "p1",
        membership_role: "contributor",
        working_branch: "@alex",
        timeline_id: "tl_collab_aaaaaaaa",
      },
    ];
    var anchored = resolveVaultChoice({ anchorVaultId: "v1", selectedKey: "", linked: linked, requireChoice: true });
    expect(anchored.mode === "anchor" && anchored.vaultId === "v1", "initialized sheet stays on its vault");

    var picked = resolveVaultChoice({ anchorVaultId: "v1", selectedKey: "v2", linked: linked, requireChoice: true });
    expect(picked.mode === "pick" && picked.vaultId === "v2", "explicit pick wins over the anchor");

    var known = resolveVaultChoice({ selectedKey: "v1", linked: linked });
    expect(known.mode === "pick" && known.title === "Studio" && known.esi_project_id === "p1", "pick carries Esi ids");
    expect(known.membership_role === "contributor" && known.working_branch === "@alex", "pick carries person-to-person write lane");
    expect(known.timeline_id === "tl_collab_aaaaaaaa", "pick reconnects the same contributor timeline");

    var fresh = resolveVaultChoice({ selectedKey: NEW_VAULT, anchorVaultId: "v1", linked: linked });
    expect(fresh.mode === "fresh", "New vault ignores the anchor");

    var ask = resolveVaultChoice({ selectedKey: "", linked: linked, requireChoice: true });
    expect(ask.mode === "need_pick", "uninitialized sheet with vaults must be picked");

    var only = resolveVaultChoice({ selectedKey: "", linked: [], requireChoice: true });
    expect(only.mode === "fresh", "no vaults yet starts a new one");

    return { ok: errors.length === 0, errors: errors };
  }

  var api = {
    NEW_VAULT: NEW_VAULT,
    sheetKeyFromName: sheetKeyFromName,
    resolveVaultChoice: resolveVaultChoice,
    selfTest: selfTest,
  };

  root.DoudVaultSheet = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : globalThis);
