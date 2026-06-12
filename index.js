#!/usr/bin/env node
/**
 * Simple terminal MQTT pub/sub tester.
 *
 * Usage:
 *   node mqtt-cli.js
 *
 * Env vars (optional):
 *   MQTT_HOST (default: localhost)
 *   MQTT_PORT (default: 1883)
 *
 * Commands (type into terminal):
 *   sub <topic>              -> subscribe to a topic
 *   unsub <topic>            -> unsubscribe from a topic
 *   pub <topic> <message>    -> publish message to topic
 *   pubjson <topic> <json>   -> publish JSON message to topic
 *   exit                     -> quit
 */

const mqtt = require("mqtt");
const readline = require("readline");

const host = process.env.MQTT_HOST || "localhost";
const port = process.env.MQTT_PORT || "1883";
const url = `mqtt://${host}:${port}`;

console.log(`Connecting to ${url} ...`);

const client = mqtt.connect(url, { protocolVersion: 5 });

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: "mqtt> ",
});

client.on("connect", () => {
  console.log(`Connected to ${url}`);
  console.log(
    "Commands: sub <topic> | unsub <topic> | pub <topic> <message> | pubjson <topic> <json> | exit\n",
  );
  rl.prompt();
});

client.on("error", (err) => {
  console.error("MQTT error:", err.message);
});

client.on("close", () => {
  console.log("Connection closed");
});

client.on("message", (topic, payload, packet) => {
  // Move to a new line so it doesn't clobber the prompt
  console.log(`\n[message] topic="${topic}"`);
  const str = payload.toString();
  try {
    const json = JSON.parse(str);
    console.log(JSON.stringify(json, null, 2));
  } catch {
    console.log(str);
  }
  rl.prompt(true);
});

rl.on("line", (line) => {
  const input = line.trim();
  if (!input) {
    rl.prompt();
    return;
  }

  const parts = input.split(" ");
  const cmd = parts[0];

  switch (cmd) {
    case "sub": {
      const topic = parts[1];
      if (!topic) {
        console.log("Usage: sub <topic>");
        break;
      }
      client.subscribe(topic, { qos: 0 }, (err) => {
        if (err) console.error(`Subscribe failed: ${err.message}`);
        else console.log(`Subscribed to "${topic}"`);
      });
      break;
    }

    case "unsub": {
      const topic = parts[1];
      if (!topic) {
        console.log("Usage: unsub <topic>");
        break;
      }
      client.unsubscribe(topic, (err) => {
        if (err) console.error(`Unsubscribe failed: ${err.message}`);
        else console.log(`Unsubscribed from "${topic}"`);
      });
      break;
    }

    case "pub": {
      const topic = parts[1];
      const message = parts.slice(2).join(" ");
      if (!topic || !message) {
        console.log("Usage: pub <topic> <message>");
        break;
      }
      client.publish(topic, message, { qos: 0 }, (err) => {
        if (err) console.error(`Publish failed: ${err.message}`);
        else console.log(`Published to "${topic}": ${message}`);
      });
      break;
    }

    case "pubjson": {
      const topic = parts[1];
      const jsonStr = parts.slice(2).join(" ");
      if (!topic || !jsonStr) {
        console.log("Usage: pubjson <topic> <json>");
        break;
      }
      try {
        // Validate JSON before sending
        JSON.parse(jsonStr);
      } catch (e) {
        console.log(`Invalid JSON: ${e.message}`);
        break;
      }
      client.publish(topic, jsonStr, { qos: 0 }, (err) => {
        if (err) console.error(`Publish failed: ${err.message}`);
        else console.log(`Published to "${topic}": ${jsonStr}`);
      });
      break;
    }

    case "exit":
    case "quit":
      client.end();
      rl.close();
      process.exit(0);
      break;

    default:
      console.log(`Unknown command: ${cmd}`);
      console.log(
        "Commands: sub <topic> | unsub <topic> | pub <topic> <message> | pubjson <topic> <json> | exit",
      );
  }

  rl.prompt();
});

rl.on("close", () => {
  client.end();
  process.exit(0);
});
