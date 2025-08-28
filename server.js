// server.js
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// Define a placeholder for the game's state. In a real application,
// this would be connected to a database like PostgreSQL or MongoDB.
const serverGameState = {
    // A mapping of player IDs (from Socket.IO) to their game data
    players: {},
    // The central, authoritative list of farm plots
    plots: [],
    // Game constants
    gameConstants: {
        crops: [
            { name: 'Moonflower', icon: '🌙', growTime: 5000 }, // 5 seconds for testing
            { name: 'Firefruit', icon: '🔥', growTime: 7000 },
            { name: 'Crystal Tree', icon: '💎', growTime: 10000 }
        ]
    }
};

// Initialize plots
for (let i = 0; i < 24; i++) {
    serverGameState.plots.push({
        planted: false,
        crop: null,
        plantTime: 0,
        ready: false
    });
}

// Serve static files from the 'public' directory
app.use(express.static('public'));

io.on('connection', (socket) => {
    console.log(`Player connected: ${socket.id}`);

    // Create a new player entry and send initial state
    serverGameState.players[socket.id] = {
        name: `Player_${Math.floor(Math.random() * 1000)}`,
        gold: 150,
        level: 1,
        // More player-specific data would go here
    };

    // Send the full game state to the new client
    socket.emit('game_state', serverGameState);

    // --- Core Game Logic Handlers ---

    // Handle a 'plant' request from a player
    socket.on('plant', (plotIndex) => {
        const plot = serverGameState.plots[plotIndex];
        const player = serverGameState.players[socket.id];

        // Server-side validation
        if (plot && !plot.planted && player) {
            // Select a random crop to plant
            const crops = serverGameState.gameConstants.crops;
            const cropType = crops[Math.floor(Math.random() * crops.length)];

            // Update the authoritative game state
            plot.planted = true;
            plot.crop = cropType;
            plot.plantTime = Date.now();
            plot.ready = false;

            // Set a timer for the crop to mature
            setTimeout(() => {
                if (plot.planted) {
                    plot.ready = true;
                    // Broadcast the state change to all clients
                    io.emit('game_state', serverGameState);
                }
            }, cropType.growTime);

            // Log the action and broadcast the updated state to all clients
            console.log(`${player.name} planted a ${cropType.name} at plot ${plotIndex}`);
            io.emit('game_state', serverGameState);
        }
    });

    // Handle a 'harvest' request from a player
    socket.on('harvest', (plotIndex) => {
        const plot = serverGameState.plots[plotIndex];
        const player = serverGameState.players[socket.id];

        // Server-side validation
        if (plot && plot.ready && plot.planted && player) {
            // Give the player resources (simplified for now)
            player.gold += 10;
            
            // Reset the plot state
            plot.planted = false;
            plot.crop = null;
            plot.ready = false;
            plot.plantTime = 0;

            // Log the action and broadcast the updated state
            console.log(`${player.name} harvested a crop at plot ${plotIndex}`);
            io.emit('game_state', serverGameState);
        }
    });

    // Handle player disconnections
    socket.on('disconnect', () => {
        console.log(`Player disconnected: ${socket.id}`);
        delete serverGameState.players[socket.id];
        // Broadcast the updated player list to all clients
        io.emit('game_state', serverGameState);
    });
});

// Start the server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
