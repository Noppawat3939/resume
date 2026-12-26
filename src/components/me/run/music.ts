// Music for the run: three workout tracks from Pixabay (free to use under the Pixabay Content License, see CREDITS.md).
// One is picked at random each time the page loads; when it ends the next one follows. Nothing is downloaded until the
// visitor turns the music on, and it only starts from that click: browsers do not let a page start sound by itself.

export type Track = { title: string; artist: string; url: URL };

// `new URL(..., import.meta.url)` lets the bundler hash each file and add the basePath used on GitHub Pages
export const TRACKS: Track[] = [
  {
    title: "Gym Motivation",
    artist: "Kulakovka",
    url: new URL("../../../assets/music/gym-motivation.m4a", import.meta.url),
  },
  {
    title: "Workout",
    artist: "Sub_Clair",
    url: new URL("../../../assets/music/workout-hip-hop.m4a", import.meta.url),
  },
  {
    title: "Workout",
    artist: "Kulakovka",
    url: new URL("../../../assets/music/workout-action.m4a", import.meta.url),
  },
];

export class Music {
  private audio = new Audio();
  private index = Math.floor(Math.random() * TRACKS.length);
  private on = false;
  private abort = new AbortController();

  /** onChange: whether it is playing now, and which track; called when that changes, including when playing fails. */
  constructor(private onChange: (on: boolean, track: Track) => void) {
    this.audio.preload = "none";
    this.audio.volume = 0.6;
    const { signal } = this.abort;
    this.audio.addEventListener("ended", () => this.next(), { signal });
    this.audio.addEventListener("error", () => this.fail(), { signal });
    // a hidden tab goes quiet, and picks up again when it comes back
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) this.audio.pause();
        else if (this.on) this.play();
      },
      { signal },
    );
  }

  get track() {
    return TRACKS[this.index];
  }

  /** Turn it on or off. Call from a click. */
  setOn(on: boolean) {
    this.on = on;
    if (on) this.play();
    else this.audio.pause();
    this.onChange(on, this.track);
  }

  /** Step back while something else is to be heard. (iPhones leave the volume to their own buttons.) */
  hush(quiet: boolean) {
    this.audio.volume = quiet ? 0.25 : 0.6;
  }

  destroy() {
    this.abort.abort();
    this.audio.pause();
    this.audio.removeAttribute("src");
    this.audio.load();
  }

  private play() {
    if (!this.audio.src) this.audio.src = this.track.url.href;
    // a pause straight after (a quick second click, or the tab hidden) is not a failure
    this.audio.play().catch((e: unknown) => {
      if (!(e instanceof DOMException && e.name === "AbortError")) this.fail();
    });
  }

  private next() {
    this.index = (this.index + 1) % TRACKS.length;
    this.audio.src = this.track.url.href;
    if (this.on) this.play();
    this.onChange(this.on, this.track);
  }

  /** The file did not load or the browser refused to play: show the button as off rather than pretend. */
  private fail() {
    if (!this.on) return;
    this.on = false;
    this.audio.pause();
    this.onChange(false, this.track);
  }
}
