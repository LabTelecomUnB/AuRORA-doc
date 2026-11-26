/* Registra ícones; o MkDocs Material renderiza os diagramas e gerencia o tema. */
(() => {
  /* O Material ainda usa a classe antiga ".class" nos marcadores UML.
     O Mermaid 11 gera ".classDiagram"; aplique o tema dentro do SVG,
     pois o shadow DOM do Material isola os estilos da página. */
  const diagramTheme = `
    .relation { stroke-width: 2px; }
    marker.classDiagram { overflow: visible; }
    marker.classDiagram path,
    marker.classDiagram polygon,
    marker.classDiagram circle {
      stroke: var(--md-mermaid-edge-color) !important;
      stroke-width: 1.8px !important;
      stroke-dasharray: none !important;
    }
    marker.classDiagram.dependency path,
    marker.classDiagram.composition path {
      fill: var(--md-mermaid-edge-color) !important;
    }
    marker.classDiagram.extension path,
    marker.classDiagram.extension polygon,
    marker.classDiagram.aggregation path {
      fill: var(--md-default-bg-color) !important;
    }
    marker.classDiagram.dependency path,
    marker.classDiagram.extension path,
    marker.classDiagram.extension polygon {
      transform: scale(1.35);
      transform-origin: 18px 7px;
    }
    marker.classDiagram[id$="Start"] path {
      transform-origin: 1px 7px;
    }
    marker.classDiagram.extension[id$="Start-margin"] polygon {
      transform-origin: 10px 7px;
    }
    marker:not(.classDiagram) path {
      fill: var(--md-mermaid-edge-color) !important;
      stroke: var(--md-mermaid-edge-color) !important;
    }
    .messageLine0, .messageLine1 { stroke-width: 1.5px !important; }
    .actor-line { stroke-width: 1px !important; opacity: 0.6; }
    path.edge { stroke: var(--md-mermaid-edge-color) !important; stroke-width: 1.5px !important; }
    polygon.arrow { fill: var(--md-mermaid-edge-color) !important; }
    .loopText, .loopText > tspan, .labelText, .labelText > tspan, .sectionTitle {
      fill: var(--md-mermaid-label-fg-color) !important;
    }
    .sequenceNumber { fill: var(--md-default-bg-color) !important; }
  `;
  const initialize = mermaid.initialize.bind(mermaid);
  mermaid.initialize = (config = {}) =>
    initialize({ ...config, themeCSS: `${config.themeCSS || ""}\n${diagramTheme}` });

  const iconBaseUrl = new URL(
    "../assets/images/architecture/",
    document.currentScript.src,
  );

  mermaid.registerIconPacks(
    ["mdi", "logos"].map((name) => ({
      name,
      loader: () =>
        fetch(new URL(`${name}.json`, iconBaseUrl)).then((response) => {
          if (!response.ok) throw new Error(`Falha ao carregar ícones ${name}`);
          return response.json();
        }),
    })),
  );
})();
