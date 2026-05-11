const { io } = require('socket.io-client');

const SERVER_URL = process.env.SERVER_URL || 'http://localhost:3000';
const socket = io(SERVER_URL);

// Simulate node metrics (randomized for demonstration)
let latency = Math.floor(Math.random() * 50) + 10; // 10-60ms
let load = Math.floor(Math.random() * 30) + 10;    // 10-40%

socket.on('connect', () => {
    console.log(`Connected to controller as ${socket.id}`);

    // Register as a node
    socket.emit('register_node', { latency, load });
});

socket.on('topology_update', (data) => {
    console.log(`[Topology Update] New Topology: ${data.activeTopology} (Score: ${data.score})`);

    // Simulate latency/load change due to new topology
    if (data.activeTopology === 'Mesh') {
        latency = Math.max(10, latency - 15); // Better latency
        load = Math.max(5, load - 10);        // Better load distribution
    } else if (data.activeTopology === 'Star') {
        latency = latency + 5;
        load = load + 20; // High load on central components
    } else if (data.activeTopology === 'Ring') {
        latency = latency + 20; // High latency
        load = load - 5;
    }
});

// Periodically report changing metrics to controller
setInterval(() => {
    // Introduce random fluctuations
    latency += (Math.random() * 10 - 5);
    load += (Math.random() * 10 - 5);

    // Keep bounds
    latency = Math.max(5, Math.min(latency, 200));
    load = Math.max(1, Math.min(load, 100));

    socket.emit('report_metrics', {
        latency: latency,
        load: load
    });
}, 2000);

socket.on('disconnect', () => {
    console.log('Disconnected from controller');
});
