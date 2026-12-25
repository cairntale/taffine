import { type RouteConfig, index, route } from '@react-router/dev/routes'

export default [
  index('home.tsx'),
  route('playground', 'playground.tsx'),
  route('references', 'references.tsx'),
] satisfies RouteConfig
