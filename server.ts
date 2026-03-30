import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import Database from "better-sqlite3";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("chitchat.db");

// Initialize Database Schema
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    username TEXT UNIQUE,
    avatar TEXT
  );

  CREATE TABLE IF NOT EXISTS conversations (
    id TEXT PRIMARY KEY,
    name TEXT,
    is_group INTEGER DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS conversation_participants (
    conversation_id TEXT,
    user_id TEXT,
    PRIMARY KEY (conversation_id, user_id),
    FOREIGN KEY (conversation_id) REFERENCES conversations(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT,
    sender_id TEXT,
    text TEXT,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    status TEXT DEFAULT 'sent',
    encrypted INTEGER DEFAULT 0,
    FOREIGN KEY (conversation_id) REFERENCES conversations(id),
    FOREIGN KEY (sender_id) REFERENCES users(id)
  );
`);

// Seed initial data
const seedData = () => {
  const userExists = db.prepare("SELECT id FROM users WHERE id = ?").get("user-1");
  if (!userExists) {
    db.prepare("INSERT INTO users (id, username, avatar) VALUES (?, ?, ?)").run(
      "user-1", "Om Bhagat", "https://picsum.photos/seed/om/100/100"
    );
    db.prepare("INSERT INTO users (id, username, avatar) VALUES (?, ?, ?)").run(
      "user-2", "Senior Architect", "https://picsum.photos/seed/conv-1/100/100"
    );
    db.prepare("INSERT INTO users (id, username, avatar) VALUES (?, ?, ?)").run(
      "user-3", "Dev Team Member", "https://picsum.photos/seed/user3/100/100"
    );

    db.prepare("INSERT INTO conversations (id, name, is_group) VALUES (?, ?, ?)").run(
      "conv-1", "Senior Architect", 0
    );
    db.prepare("INSERT INTO conversations (id, name, is_group) VALUES (?, ?, ?)").run(
      "conv-2", "Chit Chat Dev Team", 1
    );

    db.prepare("INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)").run("conv-1", "user-1");
    db.prepare("INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)").run("conv-1", "user-2");
    db.prepare("INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)").run("conv-2", "user-1");
    db.prepare("INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)").run("conv-2", "user-2");
    db.prepare("INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?)").run("conv-2", "user-3");

    db.prepare("INSERT INTO messages (id, conversation_id, sender_id, text, encrypted) VALUES (?, ?, ?, ?, ?)").run(
      "msg-init-1", "conv-1", "user-2", "Hey! How is the E2EE implementation going?", 1
    );
  }
};
seedData();

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer, {
    cors: {
      origin: "*",
    },
  });

  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/messages/:conversationId", (req, res) => {
    const { conversationId } = req.params;
    const messages = db.prepare("SELECT * FROM messages WHERE conversation_id = ? ORDER BY timestamp ASC").all(conversationId);
    res.json(messages);
  });

  // Socket.io logic
  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join_conversation", (conversationId) => {
      socket.join(conversationId);
      console.log(`User ${socket.id} joined conversation ${conversationId}`);
    });

    socket.on("send_message", (data) => {
      const { id, conversationId, senderId, text, encrypted } = data;
      
      // Persist to DB
      const stmt = db.prepare(`
        INSERT INTO messages (id, conversation_id, sender_id, text, encrypted)
        VALUES (?, ?, ?, ?, ?)
      `);
      stmt.run(id, conversationId, senderId, text, encrypted ? 1 : 0);

      // Broadcast to room
      io.to(conversationId).emit("receive_message", {
        ...data,
        timestamp: new Date().toISOString(),
        status: 'sent'
      });
    });

    socket.on("disconnect", () => {
      console.log("User disconnected:", socket.id);
    });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
