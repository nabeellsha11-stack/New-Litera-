// Fixed spots, as percentages of the box they sit in, each twinkling on its own delay.
// The idea comes from Magic UI's "Sparkles Text", done in CSS with no script.
const SPOTS = [
  { x: 58, y: 70, size: 18, delay: 0 },
  { x: 74, y: 52, size: 12, delay: 0.9 },
  { x: 40, y: -4, size: 14, delay: 1.7 },
  { x: 90, y: 16, size: 10, delay: 2.4 },
  { x: 8, y: 98, size: 11, delay: 3 },
]

export function SparkleField() {
  return (
    <span className="sparkle-field" aria-hidden="true">
      {SPOTS.map((spot, i) => (
        <svg
          key={i}
          className="sparkle"
          viewBox="0 0 24 24"
          style={{ left: `${spot.x}%`, top: `${spot.y}%`, width: spot.size, height: spot.size, animationDelay: `${spot.delay}s` }}
        >
          <path d="M12 0c.8 6.4 5.6 11.2 12 12-6.4.8-11.2 5.6-12 12-.8-6.4-5.6-11.2-12-12 6.4-.8 11.2-5.6 12-12z" />
        </svg>
      ))}
    </span>
  )
}
