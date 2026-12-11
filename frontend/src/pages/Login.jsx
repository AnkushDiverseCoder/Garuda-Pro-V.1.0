import { ThemeToggle } from '@/components/ui'
import { BrandPanel } from '@/auth/BrandPanel'
import { LoginForm } from '@/auth/LoginForm'

/* Login page — layout only: BrandPanel (left, desktop) + LoginForm (right).
   Full width at every size. */
export default function Login() {
  return (
    <div className="grid min-h-dvh w-full bg-background lg:grid-cols-[1.1fr_1fr]">
      <BrandPanel />
      <main className="relative flex items-center justify-center p-5 sm:p-10">
        <div className="absolute right-4 top-4"><ThemeToggle /></div>
        <LoginForm />
      </main>
    </div>
  )
}
