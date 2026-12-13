declare module "*.html" {
    const html: string;
    export default html;
}
interface Window {
    studioSound?: { play(name: string): void };
}
