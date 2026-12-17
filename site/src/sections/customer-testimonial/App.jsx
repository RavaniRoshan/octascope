import { useEffect, useRef } from 'react';
import Swiper from 'swiper/bundle';
import 'swiper/css';
import './style.css';

// Edit the testimonials and local assets here.
const testimonials = [
  { name: 'Jean English', role: 'Former Chief Marketing Officer @ Juniper Networks', quote: '“Thanks to Copy.ai, we’re generating 5x more meetings with our personalized, AI-powered GTM strategy.”', portrait: 'https://assets.21st.dev/42nd/studio/87d24030464e8dc4fd036f75656bfaea0041368111e390bfb1ccb6c00739fb0f/assets/jean.jpeg', logo: 'https://assets.21st.dev/42nd/studio/87d24030464e8dc4fd036f75656bfaea0041368111e390bfb1ccb6c00739fb0f/assets/juniper.png', company: 'Juniper Networks' },
  { name: 'Roman Olney', role: 'Head of Global Digital Experience @ Lenovo', quote: '"Copy.ai has been phenomenal in transforming the way we develop marketing content. By automating workflows that would typically take weeks and cost thousands of dollars through agencies, they\'ve saved us $16 million dollars this year alone."', portrait: 'https://assets.21st.dev/42nd/studio/87d24030464e8dc4fd036f75656bfaea0041368111e390bfb1ccb6c00739fb0f/assets/roman.avif', logo: 'https://assets.21st.dev/42nd/studio/87d24030464e8dc4fd036f75656bfaea0041368111e390bfb1ccb6c00739fb0f/assets/lenovo.avif', company: 'Lenovo' },
  { name: 'Ashley Levesque', role: 'VP of Marketing @ Banzai', quote: '“I didn\'t even know AI workflows were something that I was lacking until someone said, “Did you know you could do all of this with Copy.ai?”', portrait: 'https://assets.21st.dev/42nd/studio/87d24030464e8dc4fd036f75656bfaea0041368111e390bfb1ccb6c00739fb0f/assets/ashley.png', logo: 'https://assets.21st.dev/42nd/studio/87d24030464e8dc4fd036f75656bfaea0041368111e390bfb1ccb6c00739fb0f/assets/demio.png', company: 'Demio' },
];

export default function App() {
  const carousel = useRef(null);
  const pagination = useRef(null);
  useEffect(() => {
    const slider = new Swiper(carousel.current, {
      speed: 800, loop: true, slidesPerView: 1, spaceBetween: 0,
      autoplay: { delay: 10000, disableOnInteraction: false, pauseOnMouseEnter: true },
      mousewheel: { forceToAxis: true },
      keyboard: { enabled: true, onlyInViewport: true },
      pagination: {
        el: pagination.current, clickable: true,
        bulletClass: 'carousel-bullet', bulletActiveClass: 'is-active',
        renderBullet: (_, className) => `<div class="${className}" tabindex="0"><div class="bullet-progress"></div></div>`,
      },
      on: { autoplayTimeLeft(s, time, progress) {
        pagination.current?.querySelectorAll('.bullet-progress').forEach(bar => {
          bar.style.setProperty('--progress', bar.parentElement.classList.contains('is-active') ? progress : 0);
        });
      } },
    });
    return () => slider.destroy(true, true);
  }, []);
  return <main><section className="testimonials" aria-label="Customer testimonials">
    <div className="section-container">
      <div className="carousel-container">
        <div className="pagination-position"><div className="carousel-pagination" ref={pagination} /></div>
        <div className="swiper testimonial-carousel" ref={carousel}>
          <div className="swiper-wrapper">
            {testimonials.map(item => <div className="swiper-slide" key={item.name}>
              <article className="testimonial-card">
                <img className="portrait" src={item.portrait} alt={item.name} draggable="false" />
                <div className="testimonial-info">
                  <div className="quote"><h2>{item.quote}</h2></div>
                  <div className="attribution-row">
                    <div className="attribution"><strong>{item.name}</strong><div>{item.role}</div></div>
                    <div className="company"><img src={item.logo} alt={item.company} draggable="false" /></div>
                  </div>
                </div>
              </article>
            </div>)}
          </div>
        </div>
      </div>
    </div>
  </section></main>;
}
