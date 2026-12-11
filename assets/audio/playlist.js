// The songs on the page, in order. For each one:
//   src    the audio file in this folder (MP3)
//   art    cover image (assets/img/...); leave '' to show the music note
//   lrc    synced lyrics in .lrc format, in this folder (optional; without it the page asks LRCLIB once it is on a real host)
//   offset seconds to shift the lyrics if this copy of the song has a longer or shorter intro
export const PLAYLIST = [
  { title: 'UNDERGROUND', artist: 'Julian', art: 'assets/img/cover-underground.jpg', src: 'assets/audio/underground.mp3', lrc: '', duration: 189 },
  { title: 'I Think She Likes It', artist: 'Bicycle Ride', art: 'assets/img/cover-i-think-she-likes-it.jpg', src: 'assets/audio/i-think-she-likes-it.mp3', lrc: '', duration: 238 },
  { title: "can't help myself", artist: 'TWISTED, hxrtly', art: 'assets/img/cover-cant-help-myself.jpg', src: 'assets/audio/cant-help-myself.mp3', lrc: '', duration: 123 },
];
