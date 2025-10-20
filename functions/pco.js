import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

export default async function handler(req, res) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*'); // Allow requests from any origin
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS'); // Allow GET and OPTIONS methods
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); // Allow Content-Type header

  if (req.method === "OPTIONS") {
    // Handle preflight requests for CORS
    res.status(200).end();
    return;
  }

  if (req.method === "GET") {
    const auth = `Basic ${Buffer.from(`${process.env.PCO_CLIENT_ID}:${process.env.PCO_SECRET}`).toString("base64")}`;
    try {
      const { data } = await axios.get("https://api.planningcenteronline.com/calendar/v2/event_instances", {
        params: { include: "event", filter: "future,approved", order: "starts_at" },
        headers: { Authorization: auth },
      });

      // Filter out events with names "Divine Service" or "Sabbath School"
      const filteredIncluded = data.included.filter(item => 
        !["Divine Service", "Sabbath School"].includes(item.attributes.name)
      );

      // Filter the instances based on the filtered included events
      const filteredInstances = data.data.filter(instance => 
        filteredIncluded.some(item => item.id === instance.relationships.event.data.id)
      );

      // Track first occurrences of recurring events
      const upcomingEvents = new Set();
      const firstOccurrences = [];

      filteredInstances.forEach(instance => {
        const eventId = instance.relationships.event.data.id;
        const recurrence = instance.attributes.recurrence || "None";

        if (recurrence !== "None") {
          if (!upcomingEvents.has(eventId)) {
            upcomingEvents.add(eventId);
            firstOccurrences.push(instance);
          }
        } else {
          firstOccurrences.push(instance);
        }
      });

      res.status(200).json({ instances: firstOccurrences, included: filteredIncluded });
    } catch (error) {
      console.error("Error:", error.message);
      res.status(500).json({ error: "Failed to fetch data from Planning Center API" });
    }
  } else {
    res.setHeader("Allow", ["GET"]);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}
