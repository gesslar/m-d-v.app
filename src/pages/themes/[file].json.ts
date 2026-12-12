/** Starter themes to download: a bundled dark and light theme, renamed. */
import type {APIRoute, GetStaticPaths} from "astro"
import {getEntry} from "astro:content"
import {DEFAULT_DARK, DEFAULT_LIGHT} from "../../lib/mdv"

export const getStaticPaths = (() => [
  {params: {file: "my-dark-theme"}, props: {id: DEFAULT_DARK, name: "My dark theme"}},
  {params: {file: "my-light-theme"}, props: {id: DEFAULT_LIGHT, name: "My light theme"}},
]) satisfies GetStaticPaths

export const GET: APIRoute = async({props: {id, name}}) => {
  const body = (await getEntry("themes", id))!.body!

  return new Response(body.replace(/("name":\s*)"[^"]*"/, `$1"${name}"`))
}
