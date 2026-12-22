export const features = {
  home: "Home",
  discover: "Discover",
  lab: "Style lab",
  dna: "Style DNA",
  report: "Wrapped",
  value: "Cost per wear",
  boutique: "Boutique",
  swipe: "Quick picks",
  week: "Week planner",
  edits: "Style edit",
  archive: "Fashion archive",
  journal: "Wear diary",
  wishlist: "Wishlist",
  travel: "Travel",
  capsule: "Capsules",
  issues: "Magazine",
  mirror: "Dressing room",
  boards: "Mood boards",
  dress: "Dress me",
  challenges: "Challenges",
  quiz: "Style portrait",
  wardrobe: "Wardrobe",
  studio: "Studio",
  lookbook: "Lookbook",
  calendar: "Calendar",
  insights: "Insights",
};
export function section(path) {
  const key = path === "/" ? "home" : path.split("/")[1];
  return Object.hasOwn(features, key) ? key : null;
}
