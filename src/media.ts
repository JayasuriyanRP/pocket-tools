import { validateTrim } from './utils.ts';

export interface MediaOptions {
  start: string;
  end: string;
  videoFormat: 'mp4' | 'webm';
  audioFormat: 'mp3' | 'wav' | 'm4a';
  videoWidth: number;
  crf: number;
}

export function mediaCommand(
  id: string,
  input: string,
  options: MediaOptions,
  sourceDuration?: number,
) {
  const audio = id.startsWith('audio-') || id === 'video-audio';
  const extension = audio
    ? id === 'video-audio'
      ? 'mp3'
      : options.audioFormat
    : id === 'video-convert' || id === 'video-trim'
      ? options.videoFormat
      : 'mp4';
  const mime = {
    mp4: 'video/mp4',
    webm: 'video/webm',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    m4a: 'audio/mp4',
  }[extension];
  const name = `${id.endsWith('-trim') ? 'trimmed' : id === 'video-compressor' ? 'compressed' : audio ? 'audio' : 'converted'}.${extension}`;
  const args: string[] = [];
  let trimDuration: number | undefined;
  if (id.endsWith('-trim')) {
    const trim = validateTrim(options.start, options.end, sourceDuration);
    args.push('-ss', String(trim.start));
    trimDuration = trim.duration;
  }
  args.push('-i', input);
  if (trimDuration !== undefined)
    args.push('-t', String(trimDuration), '-af', 'asetpts=PTS-STARTPTS');
  if (audio) {
    const codec =
      extension === 'wav'
        ? ['-c:a', 'pcm_s16le']
        : extension === 'm4a'
          ? ['-c:a', 'aac', '-b:a', '128k']
          : ['-c:a', 'libmp3lame', '-b:a', '128k'];
    args.push('-vn', ...codec);
  } else if (extension === 'webm') {
    if (trimDuration !== undefined) args.push('-vf', 'setpts=PTS-STARTPTS');
    args.push(
      '-c:v',
      'libvpx',
      '-threads',
      '1',
      '-deadline',
      'realtime',
      '-cpu-used',
      '8',
      '-b:v',
      '1M',
      '-c:a',
      'libopus',
      '-b:a',
      '96k',
    );
  } else {
    args.push(
      '-vf',
      (trimDuration !== undefined ? 'setpts=PTS-STARTPTS,' : '') +
        (id === 'video-compressor'
          ? `scale=w='min(${options.videoWidth},iw)':h=-2`
          : 'scale=trunc(iw/2)*2:trunc(ih/2)*2'),
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-crf',
      String(id === 'video-compressor' ? options.crf : 23),
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '96k',
      '-movflags',
      '+faststart',
    );
  }
  return { args: [...args, name], name, mime };
}
