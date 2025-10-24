//const app = require('express')();
const express = require('express');
const app = express();
app.use(express.json());

const session = require('express-session');
const crypto = require('crypto');
const cors = require('cors');
const http = require('http').Server(app);
const io = require('socket.io')(http, {
  cors: {
    //origin: "http://localhost:4200",
    origin: ['http://localhost:4200', 'https://app.face2faces.com', 'https://api.face2faces.fr'],
    methods: ["GET", "POST"]
  },
  cookie: {
    sameSite: 'None',
    secure: true  // Si tu utilises HTTPS
  },
  pingInterval: 30000, // Définissez la fréquence des sondages (en millisecondes)
  pingTimeout: 10000,  // Définissez le temps d'attente maximal pour une réponse (en millisecondes)
});
const port = process.env.PORT || 9090;
const path = require('path');

//start middleware
// Générer une clé secrète de manière aléatoire
const secretKey = crypto.randomBytes(32).toString('hex');

// Middleware session
const sessionMiddleware = session({
    secret: secretKey,
    resave: true,
    saveUninitialized: true,
    cookie: { maxAge: 7 * 86400000 }
    //cookie: { maxAge: 86400000 }
    //cookie: { maxAge: 3600000 }  // 1 heure en millisecondes
});

app.use(sessionMiddleware);
// end middleware

const corsOptions = {
  origin: ['http://localhost:4200', 'https://app.face2faces.com', 'https://api.face2faces.fr'],  // Accepte les requêtes des deux environnements
  credentials: false,
};

app.use(cors(corsOptions));
/*
app.get('/', (req, res) => {
  res.redirect('/boucle'); // Cela générera une erreur
});*/
app.use("/", function (req, res, next) {
  res.setHeader("Access-Control-Allow-Headers","X-Requested-With,content-type");
  //res.setHeader("Access-Control-Allow-Credentials","false");
  res.setHeader("Access-Control-Allow-Methods","GET,POST, OPTIONS, PUT, PATCH, DELETE");
  next();});

app.get('/', (req, res) => {
  console.log(`user connected at ${port}/`);
});
//-------------------------------------
app.post('/emit', (req, res) => {
  const { room, message } = req.body;

  if (!room || !message) {
    return res.status(400).json({ error: 'room et message sont requis' });
  }

  io.to(room).emit('message', message);
  console.log(`➡️ Message envoyé depuis /emit à la room ${room}`, message);

  res.status(200).json({ status: 'OK' });
});
//-------------------------------------

//start use middleware
io.use((socket, next) => {
  sessionMiddleware(socket.request, socket.request.res || {}, next);
});
//end use middleware
io.on("connect", (socket) => {
  console.log("Connected client on port %s.", port);
  /*
  socket.on("message", (m) => {
    //console.log("[server](message): %s", JSON.stringify(m));
    console.log("id project: %s", m.id);
    io.emit("message", m.id);
  });*/

  socket.on("disconnect", () => {
    console.log("Client disconnected");
    /*
    socket.rooms.forEach(room => {
      socket.leave(room);
      console.log(`Client unsubscribed from room: ${room}`);
    });*/
  });

  socket.on('subscribe', (room) => {
    socket.join(room);
    console.log(`Client abonné à la room : ${room}`);
  });

  
  socket.on('unsubscribe', (room) => {
    socket.leave(room);
    console.log(`Client désabonné de la room : ${room}`);
    /*
    if (socket.rooms.has(room)) {
      socket.leave(room);
      console.log(`Client désabonné de la room : ${room}`);
    } else {
        console.log(`Le client n'était pas abonné à la room : ${room}`);
    }
    */
  });

  
  socket.on('message', (data, room) => {
    console.log(`Message reçu dans la room ${room}: ${data}`);

    
    io.to(room).emit('message', data);
  });

  // Quand un utilisateur commence à taper un message dans un groupe
  socket.on('typing', (room, userId, username, imageUrl) => {
    console.log(`Utilisateur ${userId} est en train de taper dans la room ${room}`);
    socket.to(room).emit('userTyping', { room, userId, username, imageUrl });
  });

  // Quand un utilisateur arrête de taper
  socket.on('stopTyping', (room, userId, username, imageUrl) => {
    console.log(`Utilisateur ${userId} a arrêté de taper dans la room ${room}`);
    socket.to(room).emit('userStopTyping', { room, userId, username, imageUrl });
  });

  socket.on('error', (error) => {
    console.error('Socket error:', error);
  });

  
  socket.on('disconnect', () => {
    console.log('Un client s\'est déconnecté');
  });
});
/*
io.on('connect', (socket) => {
  socket.on('chat message', msg => {
    io.emit('chat message', msg);
  });
});*/

http.listen(port, () => {
  console.log(`Socket.IO server running at ${port}/`);
});
