import { el } from '../utils/dom.js';
import { Icons } from '../utils/Icons.js';
import { Avatar } from './Avatar.js';

/**
 * Player de mensagem de voz no estilo do WhatsApp: botão de play,
 * barra de progresso, duração, velocidade (1x/1.5x/2x) e avatar.
 * Apenas um áudio toca por vez.
 */
const RATES = [1, 1.5, 2];

export class AudioPlayer {
  /** @type {AudioPlayer|null} */
  static current = null;

  /**
   * @param {{src: string, sender: string, isVoice: boolean}} options
   */
  constructor({ src, sender, isVoice }) {
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.audio.src = src;
    this.rateIndex = 0;
    this.isSeeking = false;

    this.element = this._build(sender, isVoice);
    this._bindEvents();
  }

  /** Pausa o áudio em reprodução (ex.: ao trocar de conversa). */
  static stopCurrent() {
    if (AudioPlayer.current) AudioPlayer.current.pause();
    AudioPlayer.current = null;
  }

  static formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
    const total = Math.floor(seconds);
    return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
  }

  _build(sender, isVoice) {
    this.playButton = el('button', {
      className: 'audio__play',
      attrs: { type: 'button', 'aria-label': 'Reproduzir áudio' },
      html: Icons.svg('play', 30),
    });

    this.progress = el('input', {
      className: 'audio__progress',
      attrs: { type: 'range', min: 0, max: 1000, value: 0, step: 1, 'aria-label': 'Posição do áudio' },
    });

    this.timeLabel = el('span', { className: 'audio__time', text: '0:00' });
    this.rateButton = el('button', {
      className: 'audio__rate',
      attrs: { type: 'button', 'aria-label': 'Velocidade de reprodução' },
      text: '1×',
    });

    const avatarSlot = el('span', { className: 'audio__avatar' }, [
      Avatar.create(sender, 48),
      isVoice ? el('span', { className: 'audio__mic', html: Icons.svg('mic', 16) }) : null,
    ]);

    return el('div', { className: 'audio' }, [
      avatarSlot,
      this.rateButton,
      this.playButton,
      el('div', { className: 'audio__body' }, [this.progress, el('div', { className: 'audio__info' }, [this.timeLabel])]),
    ]);
  }

  _bindEvents() {
    const { audio } = this;

    this.playButton.addEventListener('click', () => this.toggle());
    this.rateButton.addEventListener('click', () => this._cycleRate());

    this.progress.addEventListener('input', () => {
      this.isSeeking = true;
      this._paintProgress(this.progress.value / 1000);
      if (Number.isFinite(audio.duration)) {
        this.timeLabel.textContent = AudioPlayer.formatTime((this.progress.value / 1000) * audio.duration);
      }
    });
    this.progress.addEventListener('change', () => {
      if (Number.isFinite(audio.duration)) audio.currentTime = (this.progress.value / 1000) * audio.duration;
      this.isSeeking = false;
    });

    audio.addEventListener('loadedmetadata', () => this._showDuration());
    audio.addEventListener('durationchange', () => this._showDuration());
    audio.addEventListener('timeupdate', () => this._onTimeUpdate());
    audio.addEventListener('play', () => this._setPlaying(true));
    audio.addEventListener('pause', () => this._setPlaying(false));
    audio.addEventListener('ended', () => this._onEnded());
    audio.addEventListener('error', () => this.element.classList.add('audio--error'));
  }

  toggle() {
    if (this.audio.paused) {
      if (AudioPlayer.current && AudioPlayer.current !== this) AudioPlayer.current.pause();
      AudioPlayer.current = this;
      this.audio.play().catch(() => this.element.classList.add('audio--error'));
    } else {
      this.pause();
    }
  }

  pause() {
    this.audio.pause();
  }

  _setPlaying(isPlaying) {
    this.element.classList.toggle('audio--playing', isPlaying);
    this.playButton.innerHTML = Icons.svg(isPlaying ? 'pause' : 'play', 30);
    this.playButton.setAttribute('aria-label', isPlaying ? 'Pausar áudio' : 'Reproduzir áudio');
  }

  _showDuration() {
    if (this.audio.paused && this.audio.currentTime === 0) {
      this.timeLabel.textContent = AudioPlayer.formatTime(this.audio.duration);
    }
  }

  _onTimeUpdate() {
    if (this.isSeeking) return;
    const { currentTime, duration } = this.audio;
    const ratio = Number.isFinite(duration) && duration > 0 ? currentTime / duration : 0;
    this.progress.value = Math.round(ratio * 1000);
    this._paintProgress(ratio);
    this.timeLabel.textContent = AudioPlayer.formatTime(currentTime);
  }

  _onEnded() {
    this.audio.currentTime = 0;
    this.progress.value = 0;
    this._paintProgress(0);
    this._showDuration();
  }

  _cycleRate() {
    this.rateIndex = (this.rateIndex + 1) % RATES.length;
    const rate = RATES[this.rateIndex];
    this.audio.playbackRate = rate;
    this.rateButton.textContent = `${rate}×`;
  }

  _paintProgress(ratio) {
    this.progress.style.setProperty('--progress', `${(ratio * 100).toFixed(2)}%`);
  }
}

