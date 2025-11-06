import { test, expect } from '@playwright/test'
import {
  fetchJwt,
  fetchCourierJwt,
  createOrder,
  getOrderById,
  deleteOrder,
  getDeletedOrderById,
  updateOrderStatus,
  assignOrderToCourier,
} from '../../helpers/api-helper'
import { StatusDto } from '../../dto/status-dto'
import { OrderDto } from '../../dto/order-dto'
import { StatusCodes } from 'http-status-codes'

let jwt: string
// let courierJwt: string

test.beforeAll(async ({ request }) => {
  jwt = await fetchJwt(request) // student
  // courierJwt = await fetchCourierJwt(request) // courier
})

test('should log in and create an order using API helper', async ({ request }) => {
  const orderId = await createOrder(request, jwt)
  expect.soft(orderId).toBeGreaterThan(0)
})

test('should create an order and retrieve it by ID', async ({ request }) => {
  const orderId = await createOrder(request, jwt)
  expect.soft(orderId).toBeGreaterThan(0)
  const order: OrderDto = await getOrderById(request, jwt, orderId)
  expect.soft(order.id).toBe(orderId)
  expect.soft(order.status).toBe(StatusDto.OPEN)
})

test('should create, delete, and retrieve a deleted order by ID', async ({ request }) => {
  const orderId = await createOrder(request, jwt)
  console.log('orderid is ' + orderId)
  await deleteOrder(request, jwt, orderId)
  await getDeletedOrderById(request, jwt, orderId)
})

test('should create an order, assign it, update status, verify updated data, and delete it', async ({
                                                                                                      request,
                                                                                                    }) => {
  // Fetch tokens
  const jwt = await fetchJwt(request)
  const courierJwt = await fetchCourierJwt(request)

  // Create order
  const orderId = await createOrder(request, jwt)
  expect.soft(orderId).toBeGreaterThan(0)
  console.log(`Order created with ID: ${orderId}`)

  // Assign order to courier
  await assignOrderToCourier(request, courierJwt, orderId)
  console.log(`Order ${orderId} assigned to courier`)

  // Update order status
  await updateOrderStatus(request, courierJwt, orderId, StatusDto.DELIVERED)
  console.log(`Order ${orderId} status updated to DELIVERED`)

  // Verify updated data via helper
  const updatedOrder = await getOrderById(request, jwt, orderId)
  expect.soft(updatedOrder.status).toBe(StatusDto.DELIVERED)
  console.log('Verified updated order status via helper')

  // Double-check with direct GET request
  const response = await request.get(`https://backend.tallinn-learning.ee/orders/${orderId}`, {
    headers: { Authorization: `Bearer ${jwt}` },
  })
  expect(response.status()).toBe(StatusCodes.OK)
  const responseBody = await response.json()
  console.log('Final order data with new status:', responseBody)

  // Clean up (delete order)
  await deleteOrder(request, jwt, orderId)
  console.log(`Order ${orderId} deleted successfully`)
})

test('create two orders and get their ids', async ({ request }) => {
  const orderId1 = await createOrder(request, jwt)
  const orderId2 = await createOrder(request, jwt)
  expect(orderId1).toBeGreaterThan(0)
  expect(orderId2).toBeGreaterThan(0)
  const response = await request.get('https://backend.tallinn-learning.ee/orders', {
    headers: { Authorization: `Bearer ${jwt}` },
  })
  expect(response.status()).toBe(StatusCodes.OK)
  console.log('Created order IDs:', orderId1, orderId2)
})

test('should delete an order and verify it no longer appears in GET /orders', async ({ request }) => {
  const orderId = await createOrder(request, jwt)
  await deleteOrder(request, jwt, orderId)
  const response = await request.get('https://backend.tallinn-learning.ee/orders', {
    headers: { Authorization: `Bearer ${jwt}` },
  })
  expect(response.status()).toBe(StatusCodes.OK)
  const responseBody = await response.json()
  expect.soft(responseBody).not.toContain(orderId)
})