'use client'

import { useEffect, useRef, useState } from 'react'

export default function CategorySelect({ categories, initiallyMissing = false }: { categories: string[]; initiallyMissing?: boolean }) {
  const [missing, setMissing] = useState(initiallyMissing)
  const ref = useRef<HTMLSelectElement>(null)

  useEffect(() => {
    const select = ref.current
    const form = select?.form
    if (!select || !form) return
    const check = () => {
      if (!select.value) setMissing(true)
    }
    const onClick = (event: MouseEvent) => {
      const button = (event.target as HTMLElement).closest('button, input[type="submit"]') as HTMLButtonElement | null
      if (button && button.type === 'submit' && button.form === form) check()
    }
    form.addEventListener('click', onClick, true)
    form.addEventListener('submit', check, true)
    return () => {
      form.removeEventListener('click', onClick, true)
      form.removeEventListener('submit', check, true)
    }
  }, [])

  return (
    <>
      <select
        ref={ref}
        id="category"
        name="category"
        defaultValue=""
        required
        aria-invalid={missing}
        aria-describedby={missing ? 'category-message' : undefined}
        onInvalid={event => {
          event.preventDefault()
          setMissing(true)
          const form = ref.current?.form
          const firstInvalid = form?.querySelector('input:invalid, select:invalid, textarea:invalid')
          if (firstInvalid === ref.current) ref.current?.focus()
        }}
        onChange={event => {
          if (event.currentTarget.value) setMissing(false)
        }}
      >
        <option value="">Choose a category</option>
        {categories.map(category => <option key={category} value={category}>{category}</option>)}
      </select>
      {missing && <p id="category-message" role="alert" style={{ margin: 0, color: '#fcf4f3' }}>Please choose a category for this piece before publishing.</p>}
    </>
  )
}
