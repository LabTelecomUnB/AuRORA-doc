/* Amplia o SVG já renderizado pelo Material, preservando o tema e a navegação. */
(() => {
  if (document.getElementById("architecture-diagram-dialog")) return;

  const dialog = document.createElement("dialog");
  dialog.id = "architecture-diagram-dialog";
  dialog.className = "architecture-dialog md-typeset";
  dialog.setAttribute("aria-label", "Diagrama ampliado");

  const header = document.createElement("div");
  header.className = "architecture-dialog__header";
  const title = document.createElement("strong");
  title.textContent = "Diagrama";
  const close = document.createElement("button");
  close.type = "button";
  close.className = "md-button";
  close.textContent = "Fechar";
  close.addEventListener("click", () => dialog.close());
  header.append(title, close);

  const viewport = document.createElement("div");
  viewport.className = "architecture-dialog__viewport";
  dialog.append(header, viewport);
  document.body.append(dialog);

  let current = null;
  dialog.addEventListener("close", () => {
    if (!current) return;
    current.placeholder.replaceWith(current.diagram);
    current.button.focus();
    current = null;
  });

  document$.subscribe(() => {
    if (dialog.open) dialog.close();
    document.querySelectorAll(".architecture-diagram").forEach((container) => {
      if (container.querySelector(".architecture-diagram__expand")) return;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "architecture-diagram__expand md-button";
      button.textContent = "Ampliar diagrama";
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-controls", dialog.id);
      button.addEventListener("click", () => {
        const diagram = container.querySelector("div.mermaid");
        if (!diagram) return;
        const placeholder = document.createElement("span");
        diagram.before(placeholder);
        current = { diagram, placeholder, button };
        title.textContent = container.getAttribute("aria-label") || "Diagrama";
        dialog.setAttribute("aria-label", `Diagrama ampliado: ${title.textContent}`);
        dialog.style.setProperty(
          "--architecture-diagram-width",
          container.dataset.diagramWidth || "1800px",
        );
        viewport.append(diagram);
        viewport.scrollTo(0, 0);
        dialog.showModal();
      });
      container.prepend(button);
    });
  });
})();
