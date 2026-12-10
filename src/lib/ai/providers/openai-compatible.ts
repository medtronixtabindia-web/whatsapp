import { AiError, type ProviderResult } from '../types'
import { MAX_OUTPUT_TOKENS } from '../defaults'
import {
  mergeConsecutive,
  normalizeUsage,
  providerHttpError,
  toNetworkError,
  type ProviderArgs,
} from './shared'

interface CompatibleResponse {
  choices?: { message?: { content?: string } }[]
  message?: { content?: string }
  usage?: {
    prompt_tokens?: number
    completion_tokens?: number
    total_tokens?: number
  }
  prompt_eval_count?: number
  eval_count?: number
}

export async function generateOpenAiCompatible(
  args: ProviderArgs
): Promise<ProviderResult> {
  const { apiKey, baseUrl, model, systemPrompt, messages, timeoutMs } = args
  if (!baseUrl) {
    throw new AiError('The local AI base URL is missing.', {
      code: 'invalid_base_url',
      status: 400,
    })
  }

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`

  const normalizedBaseUrl = baseUrl.replace(/\/$/, '')
  const usesNativeOllamaGateway = normalizedBaseUrl.endsWith('/api')
  const endpoint = usesNativeOllamaGateway
    ? `${normalizedBaseUrl}/chat`
    : `${normalizedBaseUrl}/chat/completions`
  const requestMessages = [
    { role: 'system', content: systemPrompt },
    ...mergeConsecutive(messages),
  ]

  let res: Response
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages: requestMessages,
        ...(usesNativeOllamaGateway
          ? { options: { num_predict: MAX_OUTPUT_TOKENS } }
          : { max_tokens: MAX_OUTPUT_TOKENS }),
        stream: false,
      }),
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (err) {
    throw toNetworkError(err)
  }

  if (!res.ok) throw await providerHttpError('Local AI', res)
  const data = (await res.json().catch(() => null)) as CompatibleResponse | null
  const text = (
    data?.choices?.[0]?.message?.content ?? data?.message?.content
  )?.trim()
  if (!text) {
    throw new AiError('Local AI returned an empty response.', {
      code: 'empty_response',
    })
  }
  return {
    text,
    usage: normalizeUsage({
      prompt: data?.usage?.prompt_tokens ?? data?.prompt_eval_count,
      completion: data?.usage?.completion_tokens ?? data?.eval_count,
      total:
        data?.usage?.total_tokens ??
        (typeof data?.prompt_eval_count === 'number' &&
        typeof data?.eval_count === 'number'
          ? data.prompt_eval_count + data.eval_count
          : undefined),
    }),
  }
}
