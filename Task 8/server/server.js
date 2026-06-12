const express = require("express");
const http = require("http");
const path = require("path");
const { Server } = require("socket.io");

const app = express();

app.use(express.static(path.join(__dirname, "public")));

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

const PORT = process.env.PORT || 8080;

server.listen(PORT, () => {
  console.log(`[SERVER] Server listening on http://localhost:${PORT}`);
});

io.on("connection", (socket) => {
  console.log(`[SERVER] User connected: ${socket.id}`);

  socket.on("join", (data) => {
    if (!data.roomId) {
      console.log(
        "[ERROR] User " + socket.id + " tried to join without roomId",
      );
      return socket.emit("error", "Missing roomId");
    }

    const room = io.sockets.adapter.rooms.get(data.roomId);
    const numClients = room ? room.size : 0;

    if (numClients >= 2) {
      console.log(
        "[ROOM " +
          data.roomId +
          "] Room is full. User " +
          socket.id +
          " rejected",
      );
      socket.emit("full");
      return;
    }

    socket.join(data.roomId);
    socket.room = data.roomId;

    console.log(
      "[ROOM " +
        data.roomId +
        "] User " +
        socket.id +
        " joined. Users in room: " +
        (numClients + 1),
    );

    if (numClients === 0) {
      socket.emit("init");
    } else if (numClients === 1) {
      console.log(
        "[ROOM " + data.roomId + "] Two users are sharing the same room",
      );
      io.to(data.roomId).emit("ready");
    }
  });

  socket.on("signal", (data) => {
    if (socket.room && data && data.desc) {
      io.to(socket.room).emit("desc", data.desc);
    }
  });

  socket.on("disconnect", () => {
    if (socket.room) {
      io.to(socket.room).emit("disconnected");
      console.log(
        "[ROOM " + socket.room + "] User " + socket.id + " disconnected",
      );
    } else {
      console.log("[SERVER] User disconnected: " + socket.id);
    }
  });
});
