import { searchData, searchHash } from "../../search/data";

export function getStaticPaths() {
  return [{ params: { hash: searchHash } }];
}

export function GET() {
  return new Response(searchData, { headers: { "Content-Type": "application/json" } });
}
