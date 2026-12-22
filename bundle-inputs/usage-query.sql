SELECT agent_id, message_id, input_tokens, output_tokens, created_at
FROM agent.agent_message_token_usage
WHERE agent_id IN ('e19b6268-5d4b-4243-87d9-1e08e023adc4', 'edee9723-64f2-414e-8489-6796b74ab318')
ORDER BY created_at;
