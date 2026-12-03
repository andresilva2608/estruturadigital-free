import { PubSub, Topic } from '@google-cloud/pubsub';

// Pub/Sub is disabled until topics are created in GCP.
// Set PUBSUB_ENABLED=true in env vars to re-enable.
const PUBSUB_ENABLED = process.env.PUBSUB_ENABLED === 'true';

let pubsub: PubSub | null = null;

function getPubSub(): PubSub {
  if (!pubsub) {
    pubsub = new PubSub({
      projectId: process.env.GOOGLE_PROJECT_ID,
    });
  }
  return pubsub;
}

// Topic names from env
export const TOPICS = {
  TRACKING: process.env.PUBSUB_TOPIC_TRACKING || 'tracking-events',
  WEBHOOKS: process.env.PUBSUB_TOPIC_WEBHOOKS || 'webhook-events',
  CERTIFICATES: process.env.PUBSUB_TOPIC_CERTIFICATES || 'certificate-generation',
  NOTIFICATIONS: process.env.PUBSUB_TOPIC_NOTIFICATIONS || 'notification-events',
  WHATSAPP: process.env.PUBSUB_TOPIC_WHATSAPP || 'whatsapp-events',
  AGENTS: process.env.PUBSUB_TOPIC_AGENTS || 'agent-requests',
  SKYADS_SYNC: process.env.PUBSUB_TOPIC_SKYADS_SYNC || 'skyads-sync',
  SKYADS_AGENT: process.env.PUBSUB_TOPIC_SKYADS_AGENT || 'skyads-agent',
} as const;

const topicCache: Map<string, Topic> = new Map();

function getTopic(topicName: string): Topic {
  if (!topicCache.has(topicName)) {
    topicCache.set(topicName, getPubSub().topic(topicName));
  }
  return topicCache.get(topicName)!;
}

export async function publishEvent<T extends Record<string, unknown>>(
  topicName: string,
  data: T,
  attributes?: Record<string, string>
): Promise<string> {
  if (!PUBSUB_ENABLED) return '';
  const topic = getTopic(topicName);
  const messageBuffer = Buffer.from(JSON.stringify(data));

  const messageId = await topic.publishMessage({
    data: messageBuffer,
    attributes,
  });

  return messageId;
}

export async function publishBatch<T extends Record<string, unknown>>(
  topicName: string,
  messages: Array<{ data: T; attributes?: Record<string, string> }>
): Promise<string[]> {
  if (!PUBSUB_ENABLED) return [];
  const topic = getTopic(topicName);

  const promises = messages.map((msg) =>
    topic.publishMessage({
      data: Buffer.from(JSON.stringify(msg.data)),
      attributes: msg.attributes,
    })
  );

  return Promise.all(promises);
}

export { getPubSub };
