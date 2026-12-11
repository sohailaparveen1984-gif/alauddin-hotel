import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSafeHttpOrRelativeUrl,
  menuItemInputSchema,
  reservationInputSchema,
  sanitizePlainText,
} from './validation';

function futureDateString(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

test('sanitizePlainText strips angle brackets and control chars', () => {
  const cleaned = sanitizePlainText('  <script>alert(1)</script> Hello\u0007  ');
  assert.equal(cleaned.includes('<'), false);
  assert.equal(cleaned.includes('>'), false);
  assert.equal(cleaned.includes('Hello'), true);
});

test('isSafeHttpOrRelativeUrl blocks javascript: and data: URIs', () => {
  assert.equal(isSafeHttpOrRelativeUrl('javascript:alert(1)'), false);
  assert.equal(isSafeHttpOrRelativeUrl('data:text/html,<script>1</script>'), false);
  assert.equal(isSafeHttpOrRelativeUrl('//evil.example/a.png'), false);
  assert.equal(isSafeHttpOrRelativeUrl('/uploads/dish.jpg'), true);
  assert.equal(isSafeHttpOrRelativeUrl('https://example.com/dish.webp'), true);
});

test('reservationInputSchema accepts valid reservation and rejects past dates or huge parties', () => {
  const valid = reservationInputSchema.safeParse({
    customer_name: 'Zoya Khan',
    phone: '+91 98100 12345',
    email: 'zoya@example.com',
    reservation_date: futureDateString(2),
    reservation_time: '19:30',
    guest_count: 4,
    special_requests: 'Quiet corner table',
  });
  assert.equal(valid.success, true);

  const past = reservationInputSchema.safeParse({
    customer_name: 'Zoya Khan',
    phone: '+91 98100 12345',
    reservation_date: '2020-01-01',
    reservation_time: '19:30',
    guest_count: 4,
  });
  assert.equal(past.success, false);

  const tooMany = reservationInputSchema.safeParse({
    customer_name: 'Zoya Khan',
    phone: '+91 98100 12345',
    reservation_date: futureDateString(2),
    reservation_time: '19:30',
    guest_count: 55,
  });
  assert.equal(tooMany.success, false);
});

test('menuItemInputSchema rejects negative price and unsafe image URL', () => {
  const badPrice = menuItemInputSchema.safeParse({
    category_id: 'cat-chicken-biryani',
    name: 'Test Biryani',
    description: 'Rich saffron basmati',
    price: -10,
    image_url: '/uploads/a.jpg',
  });
  assert.equal(badPrice.success, false);

  const badUrl = menuItemInputSchema.safeParse({
    category_id: 'cat-chicken-biryani',
    name: 'Test Biryani',
    description: 'Rich saffron basmati',
    price: 500,
    image_url: 'javascript:alert(1)',
  });
  assert.equal(badUrl.success, false);
});
