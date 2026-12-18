import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../context/LanguageContext';
import './PromoVideoSection.css';

const YOUTUBE_VIDEO_ID = '89JDMKiFYl0';

const loadYouTubeAPI = () =>
  new Promise((resolve) => {
    if (window.YT?.Player) {
      resolve(window.YT);
      return;
    }
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prevReady) prevReady();
      resolve(window.YT);
    };
    if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.head.appendChild(tag);
    }
  });

const PromoVideoSection = () => {
  const { lang } = useLanguage();
  const isVi = lang !== 'en';
  const sectionRef = useRef(null);
  const playerHostRef = useRef(null);
  const playerRef = useRef(null);
  const inViewRef = useRef(false);

  const [isMuted, setIsMuted] = useState(true);
  const [volume, setVolume] = useState(80);
  const [playerReady, setPlayerReady] = useState(false);
  const [shouldLoadPlayer, setShouldLoadPlayer] = useState(false);

  // Chỉ tải YouTube IFrame API (~1.2MB) khi người dùng cuộn tới gần khu vực video
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setShouldLoadPlayer(true);
      return undefined;
    }

    const preloadObserver = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldLoadPlayer(true);
          preloadObserver.disconnect();
        }
      },
      { rootMargin: '350px 0px' }
    );

    preloadObserver.observe(el);
    return () => preloadObserver.disconnect();
  }, []);

  useEffect(() => {
    if (!shouldLoadPlayer) return undefined;
    let destroyed = false;

    loadYouTubeAPI().then((YT) => {
      if (destroyed || !playerHostRef.current) return;
      playerRef.current = new YT.Player(playerHostRef.current, {
        videoId: YOUTUBE_VIDEO_ID,
        playerVars: {
          autoplay: 0,
          mute: 1,
          loop: 1,
          playlist: YOUTUBE_VIDEO_ID,
          playsinline: 1,
          rel: 0,
          modestbranding: 1,
          origin: window.location.origin,
        },
        events: {
          onReady: (event) => {
            if (destroyed) return;
            setPlayerReady(true);
            event.target.mute();
            event.target.setVolume(80);
            if (inViewRef.current) {
              event.target.playVideo();
            }
          },
        },
      });
    });

    return () => {
      destroyed = true;
      if (playerRef.current?.destroy) {
        playerRef.current.destroy();
        playerRef.current = null;
      }
    };
  }, [shouldLoadPlayer]);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        inViewRef.current = entry.isIntersecting;
        const p = playerRef.current;
        if (!p) return;
        if (entry.isIntersecting) {
          p.playVideo?.();
        } else {
          p.pauseVideo?.();
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const toggleSound = () => {
    const p = playerRef.current;
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (!p || !playerReady) return;

    if (nextMuted) {
      p.mute?.();
    } else {
      const targetVol = volume > 0 ? volume : 80;
      if (volume === 0) setVolume(80);
      p.unMute?.();
      p.setVolume?.(targetVol);
    }
  };

  const handleVolumeChange = (e) => {
    const nextVol = Number(e.target.value);
    setVolume(nextVol);
    const p = playerRef.current;

    if (nextVol === 0) {
      setIsMuted(true);
      p?.mute?.();
    } else {
      setIsMuted(false);
      if (p && playerReady) {
        p.unMute?.();
        p.setVolume?.(nextVol);
      }
    }
  };

  return (
    <section className="promo-video-section" ref={sectionRef} aria-label="giatsaytienloi Video">
      <div className="promo-video-container">
        <div className="promo-video-frame-wrap">
          <div ref={playerHostRef} className="promo-video-iframe" />

          <div className="promo-video-audio-bar">
            <button
              type="button"
              className="promo-video-sound-btn"
              onClick={toggleSound}
              aria-label={isMuted ? (isVi ? 'Bật âm thanh' : 'Unmute') : (isVi ? 'Tắt âm thanh' : 'Mute')}
            >
              {isMuted || volume === 0 ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <line x1="23" y1="9" x2="17" y2="15" />
                  <line x1="17" y1="9" x2="23" y2="15" />
                </svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              )}
              <span>{isMuted || volume === 0 ? (isVi ? 'Bật tiếng' : 'Unmute') : `${volume}%`}</span>
            </button>

            <input
              type="range"
              min="0"
              max="100"
              value={isMuted ? 0 : volume}
              onChange={handleVolumeChange}
              className="promo-video-volume-slider"
              aria-label={isVi ? 'Điều chỉnh âm lượng' : 'Adjust volume'}
            />
          </div>
        </div>
      </div>
    </section>
  );
};

export default PromoVideoSection;
