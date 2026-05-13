import { test, expect } from '@playwright/test'

test('home page redirects to login', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/login/)
})

test('login page has form', async ({ page }) => {
  await page.goto('/login')
  await expect(page.getByRole('heading', { name: /увійти/i })).toBeVisible()
  await expect(page.locator('input[type="email"]')).toBeVisible()
  await expect(page.locator('input[type="password"]')).toBeVisible()
})
