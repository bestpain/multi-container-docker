const keys = require("./keys");

// Express App Setup
const express = require("express");
const bodyParser = require("body-parser");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(bodyParser.json());

// Create the connection to the database
const mysql = require("mysql2/promise");

console.log(keys);

async function dbConnection() {
  const mySqlConnection = await mysql.createConnection({
    host: keys.mySqlHost,
    port: keys.mySqlPort,
    user: keys.mySqlUser, // Replace with your MySQL username
    password: keys.mySqlPassword, // Replace with your MySQL password
    database: keys.mySqlDatabase, // Replace with your database name
  });

  console.log("MySQL connection started");

  return mySqlConnection;
}

let mySqlConnection;

setTimeout(() => {
  dbConnection()
    .then((connection) => {
      mySqlConnection = connection;
      mySqlConnection.query(`
        CREATE TABLE IF NOT EXISTS fib (
          number INT
        )
      `);
      console.log("Connected to MySQL");
    })
    .catch((err) => {
      console.error(err);
    });
}, 10000);

// Redis Client Setup
const redis = require("redis");
const redisClient = redis.createClient({
  host: keys.redisHost,
  port: keys.redisPort,
  retry_strategy: () => 1000,
});
const redisPublisher = redisClient.duplicate();

redisClient.on("error", (err) => {
  console.error("Redis Client Error:", err);
});

redisClient.on("connect", () => {
  console.log("Connecting to Redis...");
});

redisClient.on("ready", () => {
  console.log("Redis connection is ready!");
});

// Express route handlers

app.get("/", (req, res) => {
  res.send("Hi");
});

app.get("/values/all", async (req, res) => {
  const connection = await mySqlConnection;

  const [rows] = await connection.query("SELECT * FROM fib");

  res.send(rows);
});

app.get("/values/current", async (req, res) => {
  redisClient.hgetall("values", (err, values) => {
    res.send(values);
  });
});

app.post("/values", async (req, res) => {
  const index = req.body.index;

  if (parseInt(index) > 40) {
    return res.status(422).send("Index too high");
  }

  const connection = await mySqlConnection;

  redisClient.hset("values", index, "Nothing yet!");
  redisPublisher.publish("insert", index);
  connection.query("INSERT INTO fib(number) VALUES(?)", [index]);

  res.send({ working: true });
});

app.listen(5000, (err) => {
  console.log("Listening");
});
