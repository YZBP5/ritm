import {readFile} from 'node:fs/promises';
import {jsonRequest} from '../scripts/http-client.mjs';

const baseURL = 'https://aeth.hvmforum.space/v1';
async function headers(config) {
  try {
    const {apiKey} = JSON.parse(await readFile(config.ahubFile || '.private/ahub.json', 'utf8'));
    if (typeof apiKey !== 'string' || !apiKey.startsWith('sk-ahub-')) throw Error();
    return {Authorization:'Bearer ' + apiKey, 'Content-Type':'application/json'};
  } catch {
    throw Error('Ключ A-hub ещё не настроен на сервере');
  }
}

export async function tokenBalance(config, request = jsonRequest) {
  const response = await request(baseURL + '/usage', {headers:await headers(config),timeoutMs:8000});
  const data = response.data;
  if (response.status !== 200 || data?.object !== 'usage' || !Number.isSafeInteger(data.remaining_tokens)
      || data.remaining_tokens < 0 || !Array.isArray(data.models) || !data.models.every(id => typeof id === 'string' && id.length <= 200)) {
    throw Error('Баланс A-hub недоступен');
  }
  return {remaining:data.remaining_tokens, models:[...new Set(data.models)]};
}

export async function generateAhub(body, model, config, request = jsonRequest) {
  if (typeof model !== 'string' || !/^[\w./:-]{1,200}$/.test(model)) throw Error('Выбери модель A-hub из списка');
  const messages = [
    {role:'system', content:body.systemInstruction.parts[0].text},
    ...body.contents.map(turn => ({role:turn.role === 'model' ? 'assistant' : 'user', content:turn.parts[0].text}))
  ];
  const response = await request(baseURL + '/chat/completions', {
    method:'POST', headers:await headers(config),
    body:{model, messages, max_tokens:body.generationConfig.maxOutputTokens}, timeoutMs:90000
  });
  if (response.status !== 200) throw Error('Ошибка A-hub (' + response.status + ')');
  return response.data?.choices?.[0]?.message?.content || '';
}
