/* ═══════════════════════════════════════════════
   Mind Map – D3.js Force-Directed Graph Visualization
   Extracts concepts from conversation context and
   renders an interactive node-link diagram.
   ═══════════════════════════════════════════════ */

window.MindMap = {
    simulation: null,
    svg: null,

    /**
     * Generate and display a mind map from the current session.
     */
    async generate() {
        if (!AppState.activeProvider || !AppState.activeApiKey) {
            Utils.showToast("Please select a model and enter an API key first.");
            return;
        }
        if (!AppState.currentSessionId) {
            Utils.showToast("Start a conversation first to generate a mind map.");
            return;
        }

        Utils.showToast("Generating mind map…");

        try {
            const resp = await fetch("/api/mindmap/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    session_id: AppState.currentSessionId,
                    model_provider: AppState.activeProvider,
                    api_key: AppState.activeApiKey,
                }),
            });
            const data = await resp.json();

            if (data.error) {
                Utils.showToast("Mind map error: " + data.error);
                return;
            }

            if (!data.nodes || data.nodes.length === 0) {
                Utils.showToast("Could not extract concepts from this conversation.");
                return;
            }

            MindMap.showPanel(data);
        } catch (err) {
            console.error("Mind map generation failed:", err);
            Utils.showToast("Failed to generate mind map.");
        }
    },

    /**
     * Show the mind map modal/overlay with D3.js visualization.
     */
    showPanel(mapData) {
        // Remove existing
        const old = document.querySelector(".mindmap-overlay");
        if (old) old.remove();

        const overlay = document.createElement("div");
        overlay.className = "mindmap-overlay";
        overlay.innerHTML = `
            <div class="mindmap-panel">
                <div class="mindmap-panel-header">
                    <div class="mindmap-panel-title">
                        <span class="material-icons-round">hub</span>
                        <div>
                            <h3>Concept Mind Map</h3>
                            <span class="mindmap-topic">${Utils.escapeHtml(mapData.central_topic || "Session Concepts")}</span>
                        </div>
                    </div>
                    <div class="mindmap-controls">
                        <button class="mindmap-zoom-btn" data-action="zoomIn" title="Zoom In">
                            <span class="material-icons-round">zoom_in</span>
                        </button>
                        <button class="mindmap-zoom-btn" data-action="zoomOut" title="Zoom Out">
                            <span class="material-icons-round">zoom_out</span>
                        </button>
                        <button class="mindmap-zoom-btn" data-action="reset" title="Reset View">
                            <span class="material-icons-round">center_focus_strong</span>
                        </button>
                        <button class="mindmap-close-btn">
                            <span class="material-icons-round">close</span>
                        </button>
                    </div>
                </div>
                <div class="mindmap-canvas" id="mindmap-canvas"></div>
            </div>`;

        document.body.appendChild(overlay);

        // Close handlers
        overlay.querySelector(".mindmap-close-btn").addEventListener("click", () => {
            MindMap.destroy();
            overlay.remove();
        });
        overlay.addEventListener("click", (e) => {
            if (e.target === overlay) {
                MindMap.destroy();
                overlay.remove();
            }
        });

        // Wait for DOM then render
        requestAnimationFrame(() => {
            MindMap.renderGraph(mapData);
        });

        // Zoom controls
        overlay.querySelectorAll(".mindmap-zoom-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                const action = btn.dataset.action;
                MindMap.handleZoom(action);
            });
        });
    },

    /**
     * Render the D3.js force-directed graph.
     */
    renderGraph(mapData) {
        const container = document.getElementById("mindmap-canvas");
        if (!container) return;

        const width = container.clientWidth;
        const height = container.clientHeight;

        // Color palette for groups
        const groupColors = [
            "#6366f1", "#8b5cf6", "#ec4899", "#f43f5e",
            "#f97316", "#eab308", "#22c55e", "#06b6d4",
            "#3b82f6", "#a855f7",
        ];

        // Prepare data
        const nodes = mapData.nodes.map((n) => ({
            id: n.id,
            label: n.label,
            group: n.group || 0,
            isCentral: n.label.toLowerCase() === (mapData.central_topic || "").toLowerCase(),
        }));

        const nodeIds = new Set(nodes.map((n) => n.id));
        const links = mapData.edges
            .filter((e) => nodeIds.has(e.source) && nodeIds.has(e.target))
            .map((e) => ({
                source: e.source,
                target: e.target,
                label: e.label || "",
            }));

        // Create SVG
        const svg = d3
            .select(container)
            .append("svg")
            .attr("width", width)
            .attr("height", height)
            .attr("viewBox", [0, 0, width, height]);

        MindMap.svg = svg;

        // Zoom behavior
        const zoomBehavior = d3.zoom()
            .scaleExtent([0.3, 4])
            .on("zoom", (event) => {
                g.attr("transform", event.transform);
            });

        svg.call(zoomBehavior);
        MindMap._zoomBehavior = zoomBehavior;

        const g = svg.append("g");

        // Arrow marker
        svg.append("defs").append("marker")
            .attr("id", "arrowhead")
            .attr("viewBox", "-0 -5 10 10")
            .attr("refX", 25)
            .attr("refY", 0)
            .attr("orient", "auto")
            .attr("markerWidth", 8)
            .attr("markerHeight", 8)
            .append("path")
            .attr("d", "M 0,-5 L 10,0 L 0,5")
            .attr("fill", "var(--text-secondary, #888)");

        // Simulation
        const simulation = d3.forceSimulation(nodes)
            .force("link", d3.forceLink(links).id((d) => d.id).distance(120))
            .force("charge", d3.forceManyBody().strength(-300))
            .force("center", d3.forceCenter(width / 2, height / 2))
            .force("collision", d3.forceCollide().radius(50));

        MindMap.simulation = simulation;

        // Links
        const link = g.append("g")
            .attr("class", "mindmap-links")
            .selectAll("line")
            .data(links)
            .join("line")
            .attr("class", "mindmap-link")
            .attr("marker-end", "url(#arrowhead)");

        // Link labels
        const linkLabel = g.append("g")
            .attr("class", "mindmap-link-labels")
            .selectAll("text")
            .data(links.filter((l) => l.label))
            .join("text")
            .attr("class", "mindmap-link-label")
            .text((d) => d.label);

        // Node groups
        const node = g.append("g")
            .attr("class", "mindmap-nodes")
            .selectAll("g")
            .data(nodes)
            .join("g")
            .attr("class", (d) => `mindmap-node ${d.isCentral ? "central" : ""}`)
            .call(d3.drag()
                .on("start", (event, d) => {
                    if (!event.active) simulation.alphaTarget(0.3).restart();
                    d.fx = d.x;
                    d.fy = d.y;
                })
                .on("drag", (event, d) => {
                    d.fx = event.x;
                    d.fy = event.y;
                })
                .on("end", (event, d) => {
                    if (!event.active) simulation.alphaTarget(0);
                    d.fx = null;
                    d.fy = null;
                })
            );

        // Node circles
        node.append("circle")
            .attr("r", (d) => d.isCentral ? 22 : 14)
            .attr("fill", (d) => groupColors[d.group % groupColors.length])
            .attr("stroke", "var(--bg-primary, #fff)")
            .attr("stroke-width", 2);

        // Node labels
        node.append("text")
            .attr("class", "mindmap-node-label")
            .attr("dy", (d) => d.isCentral ? 36 : 28)
            .attr("text-anchor", "middle")
            .text((d) => d.label);

        // Tooltip on hover
        node.append("title").text((d) => d.label);

        // Tick
        simulation.on("tick", () => {
            link
                .attr("x1", (d) => d.source.x)
                .attr("y1", (d) => d.source.y)
                .attr("x2", (d) => d.target.x)
                .attr("y2", (d) => d.target.y);

            linkLabel
                .attr("x", (d) => (d.source.x + d.target.x) / 2)
                .attr("y", (d) => (d.source.y + d.target.y) / 2);

            node.attr("transform", (d) => `translate(${d.x},${d.y})`);
        });
    },

    /**
     * Handle zoom control buttons.
     */
    handleZoom(action) {
        if (!MindMap.svg || !MindMap._zoomBehavior) return;
        const svg = MindMap.svg;
        const zoom = MindMap._zoomBehavior;

        if (action === "zoomIn") {
            svg.transition().duration(300).call(zoom.scaleBy, 1.3);
        } else if (action === "zoomOut") {
            svg.transition().duration(300).call(zoom.scaleBy, 0.7);
        } else if (action === "reset") {
            svg.transition().duration(500).call(zoom.transform, d3.zoomIdentity);
        }
    },

    /**
     * Cleanup simulation.
     */
    destroy() {
        if (MindMap.simulation) {
            MindMap.simulation.stop();
            MindMap.simulation = null;
        }
        MindMap.svg = null;
        MindMap._zoomBehavior = null;
    },
};
