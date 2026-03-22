const $ = (id) => document.getElementById(id);

$("btnClose").addEventListener("click", (e) => {
  e.preventDefault();
  window.esiCommitHud.close();
});

$("btnOpenMain").addEventListener("click", async (e) => {
  e.preventDefault();
  const draft = ($("draftNote").value || "").trim();
  await window.esiCommitHud.openMainWithDraft(draft);
});

// Enter in textarea: Ctrl+Enter opens main
$("draftNote").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    $("btnOpenMain").click();
  }
});
