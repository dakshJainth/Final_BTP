const socket = io();

// Network UI elements
const elActiveTopology = document.getElementById('activeTopology');
const elNodeCount = document.getElementById('nodeCount');
const elAvgLatency = document.getElementById('avgLatency');
const elMaxLoad = document.getElementById('maxLoad');
const elAiScore = document.getElementById('aiScore');

// Vis.js Network Setup
const nodes = new vis.DataSet([]);
const edges = new vis.DataSet([]);

const container = document.getElementById('mynetwork');
const data = { nodes: nodes, edges: edges };
const options = {
    nodes: {
        shape: 'dot',
        size: 20,
        font: { color: '#ffffff' },
        borderWidth: 2,
        color: {
            background: '#3b82f6',
            border: '#1d4ed8',
            highlight: { background: '#60a5fa', border: '#2563eb' }
        }
    },
    edges: {
        width: 2,
        color: { color: '#64748b', highlight: '#94a3b8' },
        smooth: { type: 'continuous' }
    },
    physics: {
        barnesHut: { gravitationalConstant: -2000, centralGravity: 0.3, springLength: 95 }
    }
};
const network = new vis.Network(container, data, options);

// Current state
let nodeIds = [];
let currentTopology = 'Star';

socket.on('system_state', (state) => {
    // Update metrics UI
    elActiveTopology.textContent = state.activeTopology;
    elNodeCount.textContent = state.nodes.length;
    elAvgLatency.textContent = state.metrics.averageLatency;
    elMaxLoad.textContent = state.metrics.maxNodeLoad;
    elAiScore.textContent = state.metrics.activeScore;

    // Sync nodes
    const incomingNodeIds = state.nodes.map(n => n.id);

    // Remove disconnected nodes
    nodeIds.forEach(id => {
        if (!incomingNodeIds.includes(id)) {
            nodes.remove(id);
        }
    });

    // Add or update nodes
    state.nodes.forEach((n, index) => {
        const label = `Node ${index + 1}\nL:${Math.round(n.latency)}ms\nU:${Math.round(n.load)}%`;
        if (!nodes.get(n.id)) {
            nodes.add({ id: n.id, label: label });
        } else {
            nodes.update({ id: n.id, label: label });
        }
    });

    nodeIds = incomingNodeIds;

    // Only redraw edges if topology changed or node count changed
    if (state.activeTopology !== currentTopology || nodeIds.length !== edges.length /* rough check */) {
        currentTopology = state.activeTopology;
        drawEdges(currentTopology, nodeIds);
    }
});

// Helper to draw edges based on topology type
function drawEdges(topology, ids) {
    edges.clear();
    const newEdges = [];
    const n = ids.length;

    if (n < 2) return;

    if (topology === 'Star') {
        const center = ids[0];
        for (let i = 1; i < n; i++) {
            newEdges.push({ from: center, to: ids[i] });
        }
        // Make center node stand out
        nodes.update({ id: center, color: { background: '#10b981', border: '#059669' }, size: 30 });
        for(let i=1; i<n; i++) {
            nodes.update({ id: ids[i], color: { background: '#3b82f6', border: '#1d4ed8' }, size: 20 });
        }

    } else if (topology === 'Ring') {
        for (let i = 0; i < n; i++) {
            newEdges.push({ from: ids[i], to: ids[(i + 1) % n] });
            nodes.update({ id: ids[i], color: { background: '#3b82f6', border: '#1d4ed8' }, size: 20 });
        }

    } else if (topology === 'Tree') {
        // Simple binary tree
        for (let i = 1; i < n; i++) {
            const parentIndex = Math.floor((i - 1) / 2);
            newEdges.push({ from: ids[parentIndex], to: ids[i] });
        }
        // Make root stand out
        nodes.update({ id: ids[0], color: { background: '#f59e0b', border: '#d97706' }, size: 30 });
        for(let i=1; i<n; i++) {
            nodes.update({ id: ids[i], color: { background: '#3b82f6', border: '#1d4ed8' }, size: 20 });
        }

    } else if (topology === 'Mesh') {
        // Full mesh
        for (let i = 0; i < n; i++) {
            for (let j = i + 1; j < n; j++) {
                newEdges.push({ from: ids[i], to: ids[j] });
            }
            nodes.update({ id: ids[i], color: { background: '#8b5cf6', border: '#7c3aed' }, size: 20 });
        }
    }

    edges.add(newEdges);
}
