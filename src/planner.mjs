import { requestText } from '../public/lib/editions.js';

// A narrow deterministic policy over the available OpenAI tools, with a TF-IDF
// purpose model in the browser. No generated facts or pre-recorded tool results.
// The same published graph can be run by a visitor-selected language model.
const check = 'website_inspect_placement',
  policy = 'website_read_policy';
function read(json) {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}
function reply(tool, question) {
  const payload = read(tool.content);
  if (payload?.text) return payload.text.slice(0, 1800);
  const data = payload?.result;
  if (!data?.ok) {
    const where = /school|northbank/.test(tool.name)
      ? 'Northbank'
      : /press|inkline/.test(tool.name)
        ? 'Inkline'
        : 'This page';
    return (
      where +
      (/declined/i.test(tool.content)
        ? ' was not contacted.'
        : ' could not be verified. Check the page again.')
    );
  }
  if (tool.name === policy) {
    if (/erase|delete|every|all copies|remove/i.test(question))
      return 'I can’t erase every copy. ' + data.scope + ' ' + data.editors;
    if (/width|mobile|phone|narrow|desktop/i.test(question)) return data.mobile;
    if (/privacy|data|share|contact|safe/i.test(question))
      return (
        'Partners receive a fixed photo check request and their own case ID after you opt in. ' +
        data.scope
      );
    if (/editor|approv|rights|permission/i.test(question)) return data.editors;
    return data.preference + ' ' + data.scope;
  }
  const suggestion =
    {
      keep: 'The portrait belongs in this recap. Keep both versions.',
      done: 'Both sizes now load the approved alternative.',
      narrow:
        'Desktop changed, but mobile still shows the portrait. Ask the editor to update the narrow image.',
      replace: 'Ask the editor to switch to ' + String(data.availableAlternative).toLowerCase() + '.',
      declined: 'The publisher declined this change. It is still open.',
      unknown: 'A human needs to review this use.',
    }[data.recommendation] || 'Review the page.';
  return data.publisher + ' · ' + data.purpose + '\n“' + data.quote + '” ' + suggestion;
}
export function plan({ messages, tools = [] }) {
  if (!Array.isArray(messages) || !Array.isArray(tools)) throw Error('Missing messages or tools');
  const at = messages.findLastIndex((m) => m.role === 'user');
  const q = String(messages[at]?.content || '').trim();
  const results = messages.slice(at + 1).filter((m) => m.role === 'tool');
  if (results.length) return results.map((t) => reply(t, q)).join('\n\n');
  const available = new Set(tools.map((t) => t.function?.name));
  const use = (names) =>
    names
      .filter((n) => available.has(n))
      .map((name) => ({
        name,
        arguments: name.startsWith('website_') ? '{}' : JSON.stringify({ request: requestText }),
      }));
  const remote = ['northbank', 'inkline'].find((n) => available.has(n));
  if (remote) return use([remote]);
  if (
    /delete|erase|remove every|all copies|policy|permission|privacy|data|safe|who (can|approves)|why (does|is|can).*?(mobile|narrow|phone)|should stay|scope|what can you do/i.test(
      q,
    )
  )
    return use([policy]);
  if (!available.has(check) && !available.has('journal_reader'))
    return 'This publication does not expose an image check to this caller.';
  if (!available.has('school_reader')) return use([check]);
  const school = /northbank|course|college|student|apply|school|enrol|admission/i.test(q);
  const press = /inkline|press|sponsor|brand|logo/i.test(q);
  const recap = /weekend|journal|recap|event/i.test(q);
  if (
    /check|review|compare|three|photo|where|place|all|show|look|which|mobile|desktop|find|inspect|what|audit|ad(s)?\b/i.test(
      q,
    ) ||
    school ||
    press ||
    recap
  ) {
    const all = /all|three/i.test(q) || (!school && !press && !recap);
    return use([
      ...(all && available.has('journal_reader') ? ['journal_reader'] : recap || all ? [check] : []),
      ...(all || school ? ['school_reader'] : []),
      ...(all || press ? ['press_reader'] : []),
    ]);
  }
  return use([policy]);
}

export function completion(input) {
  const result = plan(input);
  const calls = Array.isArray(result) && result.length > 0;
  const delta = calls
    ? {
        tool_calls: result.map((fn, index) => ({
          index,
          id: 'call_' + crypto.randomUUID().replaceAll('-', ''),
          type: 'function',
          function: fn,
        })),
      }
    : { content: typeof result === 'string' ? result : 'No matching action is available on this site.' };
  const event = {
    id: 'chatcmpl-' + crypto.randomUUID(),
    model: 'recap-guide-v1',
    object: 'chat.completion.chunk',
    created: Math.floor(Date.now() / 1000),
    choices: [
      { index: 0, delta: { role: 'assistant', ...delta }, finish_reason: calls ? 'tool_calls' : 'stop' },
    ],
  };
  return new Response('data: ' + JSON.stringify(event) + '\n\ndata: [DONE]\n\n', {
    headers: { 'content-type': 'text/event-stream; charset=utf-8', 'cache-control': 'no-store' },
  });
}
