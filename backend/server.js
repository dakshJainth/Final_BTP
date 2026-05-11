const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: {
        origin: '*',
    }
});

// Serve frontend files
app.use(express.static(path.join(__dirname, 'public')));

// Topology Evaluator configuration
const TOPOLOGIES = ['Star', 'Ring', 'Mesh', 'Tree'];
let activeTopology = 'Star'; // Default
let nodes = new Map(); // id -> node data

// AI Scoring Weights (Formula: score = latencyWeight * averageLatency + loadWeight * maxNodeLoad + edgeWeight * edgeCount)
const weights = {
    latencyWeight: 0.5,
    loadWeight: 0.3,
    edgeWeight: 0.2
};

// Calculate number of edges for given node count and topology
function getEdgeCount(topology, numNodes) {
    if (numNodes <= 1) return 0;
    switch (topology) {
        case 'Star': return numNodes - 1;
        case 'Ring': return numNodes;
        case 'Tree': return numNodes - 1; // Simplification for a binary tree
        case 'Mesh': return (numNodes * (numNodes - 1)) / 2; // Full mesh
        default: return numNodes;
    }
}

// Compute the best topology
function evaluateTopologies() {
    if (nodes.size === 0) return;

    let totalLatency = 0;
    let maxLoad = 0;

    // In a real system, these would be specific to each topology's routing.
    // For this simulation, we'll base it on reported metrics.
    nodes.forEach(node => {
        totalLatency += node.latency;
        if (node.load > maxLoad) maxLoad = node.load;
    });

    const averageLatency = totalLatency / nodes.size;
    const numNodes = nodes.size;

    let bestTopology = activeTopology;
    let bestScore = Infinity;

    // Simulate evaluating each topology
    for (const topology of TOPOLOGIES) {
        const edgeCount = getEdgeCount(topology, numNodes);

        // Dynamic multipliers to simulate different topology traits
        let latencyMultiplier = 1;
        let loadMultiplier = 1;

        if (topology === 'Star') {
            // Star has low edge count, but central node might get high load
            loadMultiplier = 1.5;
            latencyMultiplier = 1.0;
        } else if (topology === 'Ring') {
            // Ring has high latency for large networks
            latencyMultiplier = 1.5 + (numNodes * 0.1);
            loadMultiplier = 1.0;
        } else if (topology === 'Mesh') {
            // Mesh has very low latency, very distributed load, but high edge count
            latencyMultiplier = 0.5;
            loadMultiplier = 0.5;
        } else if (topology === 'Tree') {
            latencyMultiplier = 1.2;
            loadMultiplier = 1.2;
        }

        const simulatedLatency = averageLatency * latencyMultiplier;
        const simulatedLoad = maxLoad * loadMultiplier;

        // Apply the AI formula: score = latencyWeight * averageLatency + loadWeight * maxNodeLoad + edgeWeight * edgeCount
        const score = (weights.latencyWeight * simulatedLatency) +
                      (weights.loadWeight * simulatedLoad) +
                      (weights.edgeWeight * edgeCount);

        if (score < bestScore) {
            bestScore = score;
            bestTopology = topology;
        }
    }

    if (bestTopology !== activeTopology) {
        console.log(`[AI Management] Switching topology from ${activeTopology} to ${bestTopology} (Score: ${bestScore.toFixed(2)})`);
        activeTopology = bestTopology;

        io.emit('topology_update', {
            activeTopology,
            score: bestScore.toFixed(2),
            timestamp: Date.now()
        });
    }

    // Broadcast state to UI
    io.emit('system_state', {
        activeTopology,
        nodes: Array.from(nodes.entries()).map(([id, data]) => ({ id, ...data })),
        metrics: {
            averageLatency: averageLatency.toFixed(2),
            maxNodeLoad: maxLoad.toFixed(2),
            activeScore: bestScore.toFixed(2)
        }
    });
}

// Socket.io connections
io.on('connection', (socket) => {
    console.log(`[+] New connection: ${socket.id}`);

    socket.on('register_node', (data) => {
        console.log(`[Node] Registered: ${socket.id}`);
        nodes.set(socket.id, {
            latency: data.latency || 0,
            load: data.load || 0,
            joinedAt: Date.now()
        });
        io.emit('node_joined', { id: socket.id, count: nodes.size });
    });

    socket.on('report_metrics', (data) => {
        if (nodes.has(socket.id)) {
            const node = nodes.get(socket.id);
            node.latency = data.latency;
            node.load = data.load;
            nodes.set(socket.id, node);
        }
    });

    socket.on('disconnect', () => {
        console.log(`[-] Disconnected: ${socket.id}`);
        if (nodes.has(socket.id)) {
            nodes.delete(socket.id);
            io.emit('node_left', { id: socket.id, count: nodes.size });
        }
    });
});

// Run AI evaluator periodically
setInterval(evaluateTopologies, 3000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Backend Central Controller running on port ${PORT}`);
});
