/**
 * Schémas Zod des réponses TVmaze utilisées par Escale.
 * Seuls les champs nécessaires sont décrits ; les autres sont ignorés.
 * Référence : https://www.tvmaze.com/api
 */
import { z } from 'zod'

const imageSchema = z.object({
  medium: z.string().nullish(),
  original: z.string().nullish(),
})

const channelSchema = z.object({ name: z.string() })

export const tvmazeEpisodeSchema = z.object({
  id: z.number().int(),
  name: z.string().nullish(),
  season: z.number().int(),
  // null pour certains épisodes spéciaux
  number: z.number().int().nullish(),
  // « regular », « significant_special », « insignificant_special »
  type: z.string().nullish(),
  runtime: z.number().nullish(),
  airstamp: z.string().nullish(),
})

export const tvmazeShowSchema = z.object({
  id: z.number().int(),
  url: z.string(),
  name: z.string(),
  genres: z.array(z.string()).default([]),
  status: z.string().nullish(),
  premiered: z.string().nullish(),
  network: channelSchema.nullish(),
  webChannel: channelSchema.nullish(),
  image: imageSchema.nullish(),
})

export const tvmazeShowWithEpisodesSchema = tvmazeShowSchema.extend({
  _embedded: z.object({ episodes: z.array(tvmazeEpisodeSchema) }),
})

export const tvmazeSearchResponseSchema = z.array(
  z.object({ score: z.number(), show: tvmazeShowSchema }),
)

export type TvmazeShow = z.infer<typeof tvmazeShowSchema>
export type TvmazeEpisode = z.infer<typeof tvmazeEpisodeSchema>
