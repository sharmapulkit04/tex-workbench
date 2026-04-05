import { Bridge } from './types';
import {
  LoadResponse,
  TraceSummary,
  TraceTree,
  SpanDetailResponse,
  TreeNode,
  DomainKeyRequest,
  DomainKeyResponse,
  ReExtractResponse,
  CollectionResponse,
  CreateCollectionRequest,
  DeleteCollectionResponse,
  RemoveTraceFromCollectionResponse,
} from '../types';

// ─── Mock Trace Summaries ─────────────────────────────────────

const mockTraces: TraceSummary[] = [
  {
    trace_id: 'trace-001-abcdef12',
    root_class: 'com.example.order.OrderService',
    root_method: 'createOrder',
    thread_name: 'http-nio-8080-exec-1',
    status: 'OK',
    span_count: 8,
    duration_nanos: 245_000_000,
    tags: { customerId: ['CUST-4872'], orderId: ['ORD-20240301-7829'] },
  },
  {
    trace_id: 'trace-002-bcdef123',
    root_class: 'com.example.payment.PaymentService',
    root_method: 'processPayment',
    thread_name: 'http-nio-8080-exec-2',
    status: 'ERROR',
    span_count: 4,
    duration_nanos: 1_890_000_000,
    tags: { orderId: ['ORD-20240301-1234'], customerId: ['CUST-9910'] },
  },
  {
    trace_id: 'trace-003-cdef1234',
    root_class: 'com.example.inventory.InventoryService',
    root_method: 'checkAvailability',
    thread_name: 'http-nio-8080-exec-3',
    status: 'OK',
    span_count: 2,
    duration_nanos: 34_000_000,
    tags: { sku: ['SKU-9281'] },
  },
  {
    trace_id: 'trace-004-def12345',
    root_class: 'com.example.notification.NotificationService',
    root_method: 'sendNotification',
    thread_name: 'async-exec-1',
    status: 'INCOMPLETE',
    span_count: 3,
    duration_nanos: null,
    tags: { userId: ['USR-1234'], orderId: ['ORD-20240301-7829'] },
  },
  {
    trace_id: 'trace-005-ef123456',
    root_class: 'com.example.auth.UserService',
    root_method: 'authenticateUser',
    thread_name: 'http-nio-8080-exec-5',
    status: 'OK',
    span_count: 6,
    duration_nanos: 89_000_000,
    tags: { userId: ['USR-1234'] },
  },
  {
    trace_id: 'trace-006-f1234567',
    root_class: 'com.example.search.SearchService',
    root_method: 'executeSearch',
    thread_name: 'http-nio-8080-exec-6',
    status: 'ERROR',
    span_count: 2,
    duration_nanos: 5_230_000_000,
    tags: null,
  },
];

// ─── Mock Trace Trees ──────────────────────────────────────────

const mockTrees: Record<string, TraceTree> = {
  'trace-001-abcdef12': {
    trace_id: 'trace-001-abcdef12',
    status: 'OK',
    duration_nanos: 245_000_000,
    root: {
      span_id: 'span-001',
      class_name: 'com.example.order.OrderService',
      method_name: 'createOrder',
      status: 'OK',
      duration_nanos: 245_000_000,
      children: [
        {
          span_id: 'span-002',
          class_name: 'com.example.order.ValidationService',
          method_name: 'validateOrder',
          status: 'OK',
          duration_nanos: 12_000_000,
          children: [],
        },
        {
          span_id: 'span-003',
          class_name: 'com.example.inventory.InventoryService',
          method_name: 'reserveStock',
          status: 'OK',
          duration_nanos: 78_000_000,
          children: [
            {
              span_id: 'span-004',
              class_name: 'com.example.inventory.WarehouseClient',
              method_name: 'checkInventory',
              status: 'OK',
              duration_nanos: 45_000_000,
              children: [],
            },
            {
              span_id: 'span-005',
              class_name: 'com.example.inventory.ReservationDao',
              method_name: 'createReservation',
              status: 'OK',
              duration_nanos: 22_000_000,
              children: [],
            },
          ],
        },
        {
          span_id: 'span-006',
          class_name: 'com.example.pricing.PricingService',
          method_name: 'calculateTotal',
          status: 'OK',
          duration_nanos: 8_000_000,
          children: [],
        },
        {
          span_id: 'span-007',
          class_name: 'com.example.payment.PaymentService',
          method_name: 'chargeCustomer',
          status: 'OK',
          duration_nanos: 135_000_000,
          children: [
            {
              span_id: 'span-008',
              class_name: 'com.example.payment.StripeAdapter',
              method_name: 'charge',
              status: 'OK',
              duration_nanos: 120_000_000,
              children: [],
            },
          ],
        },
      ],
    },
  },
  'trace-002-bcdef123': {
    trace_id: 'trace-002-bcdef123',
    status: 'ERROR',
    duration_nanos: 1_890_000_000,
    root: {
      span_id: 'span-010',
      class_name: 'com.example.payment.PaymentService',
      method_name: 'processPayment',
      status: 'ERROR',
      duration_nanos: 1_890_000_000,
      children: [
        {
          span_id: 'span-011',
          class_name: 'com.example.payment.FraudDetector',
          method_name: 'checkFraud',
          status: 'OK',
          duration_nanos: 340_000_000,
          children: [],
        },
        {
          span_id: 'span-012',
          class_name: 'com.example.payment.PaymentGateway',
          method_name: 'submitTransaction',
          status: 'ERROR',
          duration_nanos: 1_500_000_000,
          children: [
            {
              span_id: 'span-013',
              class_name: 'com.example.payment.StripeAdapter',
              method_name: 'charge',
              status: 'ERROR',
              duration_nanos: 1_450_000_000,
              children: [],
            },
          ],
        },
      ],
    },
  },
  'trace-003-cdef1234': {
    trace_id: 'trace-003-cdef1234',
    status: 'OK',
    duration_nanos: 34_000_000,
    root: {
      span_id: 'span-020',
      class_name: 'com.example.inventory.InventoryService',
      method_name: 'checkAvailability',
      status: 'OK',
      duration_nanos: 34_000_000,
      children: [
        {
          span_id: 'span-021',
          class_name: 'com.example.inventory.WarehouseClient',
          method_name: 'getStock',
          status: 'OK',
          duration_nanos: 28_000_000,
          children: [],
        },
      ],
    },
  },
  'trace-004-def12345': {
    trace_id: 'trace-004-def12345',
    status: 'INCOMPLETE',
    duration_nanos: null,
    root: {
      span_id: 'span-030',
      class_name: 'com.example.notification.NotificationService',
      method_name: 'sendNotification',
      status: 'INCOMPLETE',
      duration_nanos: null,
      children: [
        {
          span_id: 'span-031',
          class_name: 'com.example.notification.EmailService',
          method_name: 'sendEmail',
          status: 'OK',
          duration_nanos: 156_000_000,
          children: [],
        },
        {
          span_id: 'span-032',
          class_name: 'com.example.notification.SmsService',
          method_name: 'sendSms',
          status: 'INCOMPLETE',
          duration_nanos: null,
          children: [],
        },
      ],
    },
  },
  'trace-005-ef123456': {
    trace_id: 'trace-005-ef123456',
    status: 'OK',
    duration_nanos: 89_000_000,
    root: {
      span_id: 'span-040',
      class_name: 'com.example.auth.UserService',
      method_name: 'authenticateUser',
      status: 'OK',
      duration_nanos: 89_000_000,
      children: [
        {
          span_id: 'span-041',
          class_name: 'com.example.auth.CredentialValidator',
          method_name: 'validate',
          status: 'OK',
          duration_nanos: 15_000_000,
          children: [],
        },
        {
          span_id: 'span-042',
          class_name: 'com.example.auth.UserRepository',
          method_name: 'findByUsername',
          status: 'OK',
          duration_nanos: 23_000_000,
          children: [],
        },
        {
          span_id: 'span-043',
          class_name: 'com.example.auth.TokenService',
          method_name: 'generateToken',
          status: 'OK',
          duration_nanos: 8_000_000,
          children: [],
        },
        {
          span_id: 'span-044',
          class_name: 'com.example.auth.SessionManager',
          method_name: 'createSession',
          status: 'OK',
          duration_nanos: 35_000_000,
          children: [
            {
              span_id: 'span-045',
              class_name: 'com.example.cache.RedisClient',
              method_name: 'set',
              status: 'OK',
              duration_nanos: 12_000_000,
              children: [],
            },
          ],
        },
      ],
    },
  },
  'trace-006-f1234567': {
    trace_id: 'trace-006-f1234567',
    status: 'ERROR',
    duration_nanos: 5_230_000_000,
    root: {
      span_id: 'span-050',
      class_name: 'com.example.search.SearchService',
      method_name: 'executeSearch',
      status: 'ERROR',
      duration_nanos: 5_230_000_000,
      children: [
        {
          span_id: 'span-051',
          class_name: 'com.example.search.ElasticSearchClient',
          method_name: 'query',
          status: 'ERROR',
          duration_nanos: 5_100_000_000,
          children: [],
        },
      ],
    },
  },
};

// ─── Mock Span Details ─────────────────────────────────────────

const mockSpanDetails: Record<string, SpanDetailResponse> = {
  'span-001': {
    trace_id: 'trace-001-abcdef12',
    span_id: 'span-001',
    parent_span_id: null,
    class_name: 'com.example.order.OrderService',
    method_name: 'createOrder',
    param_types: ['com.example.order.OrderRequest', 'java.lang.String'],
    param_names: ['request', 'customerId'],
    args: [
      {
        items: [
          { sku: 'SKU-9281', quantity: 2, unitPrice: 49.99 },
          { sku: 'SKU-1037', quantity: 1, unitPrice: 89.99 },
        ],
        shippingAddress: {
          street: '742 Evergreen Terrace',
          city: 'Springfield',
          state: 'IL',
          zip: '62704',
        },
        priority: 'STANDARD',
      },
      'CUST-4872',
    ],
    return_value: JSON.stringify({
      orderId: 'ORD-20240301-7829',
      status: 'CONFIRMED',
      totalAmount: 189.97,
      estimatedDelivery: '2024-03-05',
    }),
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 0,
    thread_name: 'http-nio-8080-exec-1',
    entered_at: 1000000000,
    exited_at: 1245000000,
    duration_nanos: 245_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: null,
    children_summary: [
      { span_id: 'span-002', class_name: 'com.example.order.ValidationService', method_name: 'validateOrder', status: 'OK', duration_nanos: 12_000_000 },
      { span_id: 'span-003', class_name: 'com.example.inventory.InventoryService', method_name: 'reserveStock', status: 'OK', duration_nanos: 78_000_000 },
      { span_id: 'span-006', class_name: 'com.example.pricing.PricingService', method_name: 'calculateTotal', status: 'OK', duration_nanos: 8_000_000 },
      { span_id: 'span-007', class_name: 'com.example.payment.PaymentService', method_name: 'chargeCustomer', status: 'OK', duration_nanos: 135_000_000 },
    ],
  },
  'span-002': {
    trace_id: 'trace-001-abcdef12',
    span_id: 'span-002',
    parent_span_id: 'span-001',
    class_name: 'com.example.order.ValidationService',
    method_name: 'validateOrder',
    param_types: ['com.example.order.OrderRequest'],
    param_names: ['request'],
    args: [
      {
        items: [
          { sku: 'SKU-9281', quantity: 2, unitPrice: 49.99 },
          { sku: 'SKU-1037', quantity: 1, unitPrice: 89.99 },
        ],
        shippingAddress: {
          street: '742 Evergreen Terrace',
          city: 'Springfield',
          state: 'IL',
          zip: '62704',
        },
        priority: 'STANDARD',
      },
    ],
    return_value: '"void"',
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 1,
    thread_name: 'http-nio-8080-exec-1',
    entered_at: 1002000000,
    exited_at: 1014000000,
    duration_nanos: 12_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-001', class_name: 'com.example.order.OrderService', method_name: 'createOrder', status: 'OK', duration_nanos: 245_000_000 },
    children_summary: [],
  },
  'span-003': {
    trace_id: 'trace-001-abcdef12',
    span_id: 'span-003',
    parent_span_id: 'span-001',
    class_name: 'com.example.inventory.InventoryService',
    method_name: 'reserveStock',
    param_types: ['java.util.List'],
    param_names: ['items'],
    args: [
      [
        { sku: 'SKU-9281', quantity: 2 },
        { sku: 'SKU-1037', quantity: 1 },
      ],
    ],
    return_value: JSON.stringify({ reserved: true, reservationId: 'RES-7821' }),
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 1,
    thread_name: 'http-nio-8080-exec-1',
    entered_at: 1015000000,
    exited_at: 1093000000,
    duration_nanos: 78_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-001', class_name: 'com.example.order.OrderService', method_name: 'createOrder', status: 'OK', duration_nanos: 245_000_000 },
    children_summary: [
      { span_id: 'span-004', class_name: 'com.example.inventory.WarehouseClient', method_name: 'checkInventory', status: 'OK', duration_nanos: 45_000_000 },
      { span_id: 'span-005', class_name: 'com.example.inventory.ReservationDao', method_name: 'createReservation', status: 'OK', duration_nanos: 22_000_000 },
    ],
  },
  'span-004': {
    trace_id: 'trace-001-abcdef12',
    span_id: 'span-004',
    parent_span_id: 'span-003',
    class_name: 'com.example.inventory.WarehouseClient',
    method_name: 'checkInventory',
    param_types: ['java.lang.String', 'int'],
    param_names: ['sku', 'quantity'],
    args: ['SKU-9281', 2],
    return_value: JSON.stringify({ available: true, stockLevel: 147 }),
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 2,
    thread_name: 'http-nio-8080-exec-1',
    entered_at: 1020000000,
    exited_at: 1065000000,
    duration_nanos: 45_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-003', class_name: 'com.example.inventory.InventoryService', method_name: 'reserveStock', status: 'OK', duration_nanos: 78_000_000 },
    children_summary: [],
  },
  'span-005': {
    trace_id: 'trace-001-abcdef12',
    span_id: 'span-005',
    parent_span_id: 'span-003',
    class_name: 'com.example.inventory.ReservationDao',
    method_name: 'createReservation',
    param_types: ['java.lang.String', 'java.util.List'],
    param_names: ['reservationId', 'items'],
    args: ['RES-7821', [{ sku: 'SKU-9281', quantity: 2 }, { sku: 'SKU-1037', quantity: 1 }]],
    return_value: '"void"',
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 2,
    thread_name: 'http-nio-8080-exec-1',
    entered_at: 1068000000,
    exited_at: 1090000000,
    duration_nanos: 22_000_000,
    truncated: true,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-003', class_name: 'com.example.inventory.InventoryService', method_name: 'reserveStock', status: 'OK', duration_nanos: 78_000_000 },
    children_summary: [],
  },
  'span-006': {
    trace_id: 'trace-001-abcdef12',
    span_id: 'span-006',
    parent_span_id: 'span-001',
    class_name: 'com.example.pricing.PricingService',
    method_name: 'calculateTotal',
    param_types: ['java.util.List', 'java.lang.String'],
    param_names: ['items', 'promoCode'],
    args: [
      [
        { sku: 'SKU-9281', quantity: 2, unitPrice: 49.99 },
        { sku: 'SKU-1037', quantity: 1, unitPrice: 89.99 },
      ],
      null,
    ],
    return_value: JSON.stringify({ subtotal: 189.97, tax: 15.65, total: 205.62, discount: 0 }),
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 1,
    thread_name: 'http-nio-8080-exec-1',
    entered_at: 1095000000,
    exited_at: 1103000000,
    duration_nanos: 8_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-001', class_name: 'com.example.order.OrderService', method_name: 'createOrder', status: 'OK', duration_nanos: 245_000_000 },
    children_summary: [],
  },
  'span-007': {
    trace_id: 'trace-001-abcdef12',
    span_id: 'span-007',
    parent_span_id: 'span-001',
    class_name: 'com.example.payment.PaymentService',
    method_name: 'chargeCustomer',
    param_types: ['java.lang.String', 'java.math.BigDecimal'],
    param_names: ['customerId', 'amount'],
    args: ['CUST-4872', 161.97],
    return_value: JSON.stringify({ transactionId: 'TXN-8923', status: 'SETTLED', amount: 161.97 }),
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 1,
    thread_name: 'http-nio-8080-exec-1',
    entered_at: 1105000000,
    exited_at: 1240000000,
    duration_nanos: 135_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-001', class_name: 'com.example.order.OrderService', method_name: 'createOrder', status: 'OK', duration_nanos: 245_000_000 },
    children_summary: [
      { span_id: 'span-008', class_name: 'com.example.payment.StripeAdapter', method_name: 'charge', status: 'OK', duration_nanos: 120_000_000 },
    ],
  },
  'span-008': {
    trace_id: 'trace-001-abcdef12',
    span_id: 'span-008',
    parent_span_id: 'span-007',
    class_name: 'com.example.payment.StripeAdapter',
    method_name: 'charge',
    param_types: ['java.lang.String', 'java.math.BigDecimal', 'java.lang.String'],
    param_names: ['customerId', 'amount', 'currency'],
    args: ['CUST-4872', 161.97, 'USD'],
    return_value: JSON.stringify({ chargeId: 'ch_3NqEDk2e', status: 'succeeded' }),
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 2,
    thread_name: 'http-nio-8080-exec-1',
    entered_at: 1110000000,
    exited_at: 1230000000,
    duration_nanos: 120_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-007', class_name: 'com.example.payment.PaymentService', method_name: 'chargeCustomer', status: 'OK', duration_nanos: 135_000_000 },
    children_summary: [],
  },
  // Trace 2 spans (ERROR)
  'span-010': {
    trace_id: 'trace-002-bcdef123',
    span_id: 'span-010',
    parent_span_id: null,
    class_name: 'com.example.payment.PaymentService',
    method_name: 'processPayment',
    param_types: ['com.example.payment.PaymentRequest'],
    param_names: ['request'],
    args: [
      {
        orderId: 'ORD-20240301-1234',
        amount: 5299.99,
        currency: 'USD',
        paymentMethod: { type: 'CREDIT_CARD', last4: '4242', brand: 'visa' },
      },
    ],
    return_value: null,
    status: 'ERROR',
    exception_type: 'com.example.payment.PaymentDeclinedException',
    exception_message: 'Payment declined: insufficient funds for amount $5299.99',
    exception_stack: `com.example.payment.PaymentDeclinedException: Payment declined: insufficient funds for amount $5299.99
\tat com.example.payment.StripeAdapter.charge(StripeAdapter.java:87)
\tat com.example.payment.PaymentGateway.submitTransaction(PaymentGateway.java:142)
\tat com.example.payment.PaymentService.processPayment(PaymentService.java:56)
\tat sun.reflect.NativeMethodAccessorImpl.invoke0(Native Method)
\tat sun.reflect.NativeMethodAccessorImpl.invoke(NativeMethodAccessorImpl.java:62)
\tat org.springframework.web.servlet.FrameworkServlet.service(FrameworkServlet.java:897)
\tat javax.servlet.http.HttpServlet.service(HttpServlet.java:750)
\tat org.apache.catalina.core.ApplicationFilterChain.doFilter(ApplicationFilterChain.java:231)
Caused by: com.stripe.exception.CardException: Your card has insufficient funds.
\tat com.stripe.net.LiveStripeResponseGetter.handleApiError(LiveStripeResponseGetter.java:112)
\tat com.stripe.net.LiveStripeResponseGetter.request(LiveStripeResponseGetter.java:56)`,
    depth: 0,
    thread_name: 'http-nio-8080-exec-2',
    entered_at: 2000000000,
    exited_at: 3890000000,
    duration_nanos: 1_890_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: null,
    children_summary: [
      { span_id: 'span-011', class_name: 'com.example.payment.FraudDetector', method_name: 'checkFraud', status: 'OK', duration_nanos: 340_000_000 },
      { span_id: 'span-012', class_name: 'com.example.payment.PaymentGateway', method_name: 'submitTransaction', status: 'ERROR', duration_nanos: 1_500_000_000 },
    ],
  },
  'span-011': {
    trace_id: 'trace-002-bcdef123',
    span_id: 'span-011',
    parent_span_id: 'span-010',
    class_name: 'com.example.payment.FraudDetector',
    method_name: 'checkFraud',
    param_types: ['com.example.payment.PaymentRequest'],
    param_names: ['request'],
    args: [{ orderId: 'ORD-20240301-1234', amount: 5299.99 }],
    return_value: JSON.stringify({ risk: 'LOW', score: 0.12, approved: true }),
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 1,
    thread_name: 'http-nio-8080-exec-2',
    entered_at: 2050000000,
    exited_at: 2390000000,
    duration_nanos: 340_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-010', class_name: 'com.example.payment.PaymentService', method_name: 'processPayment', status: 'ERROR', duration_nanos: 1_890_000_000 },
    children_summary: [],
  },
  'span-012': {
    trace_id: 'trace-002-bcdef123',
    span_id: 'span-012',
    parent_span_id: 'span-010',
    class_name: 'com.example.payment.PaymentGateway',
    method_name: 'submitTransaction',
    param_types: ['java.math.BigDecimal', 'java.lang.String'],
    param_names: ['amount', 'paymentMethodToken'],
    args: [5299.99, 'tok_visa_4242'],
    return_value: null,
    status: 'ERROR',
    exception_type: 'com.example.payment.PaymentDeclinedException',
    exception_message: 'Payment declined: insufficient funds for amount $5299.99',
    exception_stack: `com.example.payment.PaymentDeclinedException: Payment declined: insufficient funds
\tat com.example.payment.StripeAdapter.charge(StripeAdapter.java:87)
\tat com.example.payment.PaymentGateway.submitTransaction(PaymentGateway.java:142)`,
    depth: 1,
    thread_name: 'http-nio-8080-exec-2',
    entered_at: 2400000000,
    exited_at: 3900000000,
    duration_nanos: 1_500_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-010', class_name: 'com.example.payment.PaymentService', method_name: 'processPayment', status: 'ERROR', duration_nanos: 1_890_000_000 },
    children_summary: [
      { span_id: 'span-013', class_name: 'com.example.payment.StripeAdapter', method_name: 'charge', status: 'ERROR', duration_nanos: 1_450_000_000 },
    ],
  },
  'span-013': {
    trace_id: 'trace-002-bcdef123',
    span_id: 'span-013',
    parent_span_id: 'span-012',
    class_name: 'com.example.payment.StripeAdapter',
    method_name: 'charge',
    param_types: ['java.math.BigDecimal', 'java.lang.String'],
    param_names: ['amount', 'token'],
    args: [5299.99, 'tok_visa_4242'],
    return_value: null,
    status: 'ERROR',
    exception_type: 'com.stripe.exception.CardException',
    exception_message: 'Your card has insufficient funds.',
    exception_stack: `com.stripe.exception.CardException: Your card has insufficient funds.
\tat com.stripe.net.LiveStripeResponseGetter.handleApiError(LiveStripeResponseGetter.java:112)
\tat com.stripe.net.LiveStripeResponseGetter.request(LiveStripeResponseGetter.java:56)
\tat com.example.payment.StripeAdapter.charge(StripeAdapter.java:87)`,
    depth: 2,
    thread_name: 'http-nio-8080-exec-2',
    entered_at: 2450000000,
    exited_at: 3900000000,
    duration_nanos: 1_450_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-012', class_name: 'com.example.payment.PaymentGateway', method_name: 'submitTransaction', status: 'ERROR', duration_nanos: 1_500_000_000 },
    children_summary: [],
  },
  // Trace 3 spans
  'span-020': {
    trace_id: 'trace-003-cdef1234',
    span_id: 'span-020',
    parent_span_id: null,
    class_name: 'com.example.inventory.InventoryService',
    method_name: 'checkAvailability',
    param_types: ['java.lang.String'],
    param_names: ['sku'],
    args: ['SKU-9281'],
    return_value: JSON.stringify({ available: true, stockLevel: 147, warehouse: 'US-WEST-1' }),
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 0,
    thread_name: 'http-nio-8080-exec-3',
    entered_at: 3000000000,
    exited_at: 3034000000,
    duration_nanos: 34_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: null,
    children_summary: [
      { span_id: 'span-021', class_name: 'com.example.inventory.WarehouseClient', method_name: 'getStock', status: 'OK', duration_nanos: 28_000_000 },
    ],
  },
  'span-021': {
    trace_id: 'trace-003-cdef1234',
    span_id: 'span-021',
    parent_span_id: 'span-020',
    class_name: 'com.example.inventory.WarehouseClient',
    method_name: 'getStock',
    param_types: ['java.lang.String'],
    param_names: ['sku'],
    args: ['SKU-9281'],
    return_value: '147',
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 1,
    thread_name: 'http-nio-8080-exec-3',
    entered_at: 3003000000,
    exited_at: 3031000000,
    duration_nanos: 28_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-020', class_name: 'com.example.inventory.InventoryService', method_name: 'checkAvailability', status: 'OK', duration_nanos: 34_000_000 },
    children_summary: [],
  },
  // Trace 4 spans (INCOMPLETE)
  'span-030': {
    trace_id: 'trace-004-def12345',
    span_id: 'span-030',
    parent_span_id: null,
    class_name: 'com.example.notification.NotificationService',
    method_name: 'sendNotification',
    param_types: ['java.lang.String', 'com.example.notification.NotificationPayload'],
    param_names: ['userId', 'payload'],
    args: [
      'USR-1234',
      { type: 'ORDER_CONFIRMATION', orderId: 'ORD-20240301-7829', channels: ['EMAIL', 'SMS'] },
    ],
    return_value: null,
    status: 'INCOMPLETE',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 0,
    thread_name: 'async-exec-1',
    entered_at: 4000000000,
    exited_at: null,
    duration_nanos: null,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: null,
    children_summary: [
      { span_id: 'span-031', class_name: 'com.example.notification.EmailService', method_name: 'sendEmail', status: 'OK', duration_nanos: 156_000_000 },
      { span_id: 'span-032', class_name: 'com.example.notification.SmsService', method_name: 'sendSms', status: 'INCOMPLETE', duration_nanos: null },
    ],
  },
  'span-031': {
    trace_id: 'trace-004-def12345',
    span_id: 'span-031',
    parent_span_id: 'span-030',
    class_name: 'com.example.notification.EmailService',
    method_name: 'sendEmail',
    param_types: ['java.lang.String', 'java.lang.String', 'java.lang.String'],
    param_names: ['to', 'subject', 'body'],
    args: ['user@example.com', 'Order Confirmed: ORD-20240301-7829', '<html><body>Your order has been confirmed...</body></html>'],
    return_value: '"void"',
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 1,
    thread_name: 'async-exec-1',
    entered_at: 4010000000,
    exited_at: 4166000000,
    duration_nanos: 156_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-030', class_name: 'com.example.notification.NotificationService', method_name: 'sendNotification', status: 'INCOMPLETE', duration_nanos: null },
    children_summary: [],
  },
  'span-032': {
    trace_id: 'trace-004-def12345',
    span_id: 'span-032',
    parent_span_id: 'span-030',
    class_name: 'com.example.notification.SmsService',
    method_name: 'sendSms',
    param_types: ['java.lang.String', 'java.lang.String'],
    param_names: ['phoneNumber', 'message'],
    args: ['+1-555-0142', 'Your order ORD-20240301-7829 has been confirmed.'],
    return_value: null,
    status: 'INCOMPLETE',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 1,
    thread_name: 'async-exec-1',
    entered_at: 4170000000,
    exited_at: null,
    duration_nanos: null,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-030', class_name: 'com.example.notification.NotificationService', method_name: 'sendNotification', status: 'INCOMPLETE', duration_nanos: null },
    children_summary: [],
  },
  // Trace 5 spans (complex JSON args)
  'span-040': {
    trace_id: 'trace-005-ef123456',
    span_id: 'span-040',
    parent_span_id: null,
    class_name: 'com.example.auth.UserService',
    method_name: 'authenticateUser',
    param_types: ['com.example.auth.AuthRequest'],
    param_names: ['authRequest'],
    args: [
      {
        username: 'john.doe@example.com',
        credentials: { type: 'PASSWORD', value: '***' },
        metadata: {
          ipAddress: '192.168.1.42',
          userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
          deviceFingerprint: 'fp_a1b2c3d4e5',
          geoLocation: { country: 'US', region: 'CA', city: 'San Francisco' },
        },
      },
    ],
    return_value: JSON.stringify({
      token: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3ItMTIzNCIsImlhdCI6MTcwOTMxMjAwMH0.signature',
      refreshToken: 'rt_9f8e7d6c5b4a',
      expiresIn: 3600,
      user: { id: 'USR-1234', name: 'John Doe', roles: ['USER', 'ADMIN'] },
    }),
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 0,
    thread_name: 'http-nio-8080-exec-5',
    entered_at: 5000000000,
    exited_at: 5089000000,
    duration_nanos: 89_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: null,
    children_summary: [
      { span_id: 'span-041', class_name: 'com.example.auth.CredentialValidator', method_name: 'validate', status: 'OK', duration_nanos: 15_000_000 },
      { span_id: 'span-042', class_name: 'com.example.auth.UserRepository', method_name: 'findByUsername', status: 'OK', duration_nanos: 23_000_000 },
      { span_id: 'span-043', class_name: 'com.example.auth.TokenService', method_name: 'generateToken', status: 'OK', duration_nanos: 8_000_000 },
      { span_id: 'span-044', class_name: 'com.example.auth.SessionManager', method_name: 'createSession', status: 'OK', duration_nanos: 35_000_000 },
    ],
  },
  'span-041': {
    trace_id: 'trace-005-ef123456',
    span_id: 'span-041',
    parent_span_id: 'span-040',
    class_name: 'com.example.auth.CredentialValidator',
    method_name: 'validate',
    param_types: ['java.lang.String', 'java.lang.String'],
    param_names: ['username', 'password'],
    args: ['john.doe@example.com', '***'],
    return_value: 'true',
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 1,
    thread_name: 'http-nio-8080-exec-5',
    entered_at: 5005000000,
    exited_at: 5020000000,
    duration_nanos: 15_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-040', class_name: 'com.example.auth.UserService', method_name: 'authenticateUser', status: 'OK', duration_nanos: 89_000_000 },
    children_summary: [],
  },
  'span-042': {
    trace_id: 'trace-005-ef123456',
    span_id: 'span-042',
    parent_span_id: 'span-040',
    class_name: 'com.example.auth.UserRepository',
    method_name: 'findByUsername',
    param_types: ['java.lang.String'],
    param_names: ['username'],
    args: ['john.doe@example.com'],
    return_value: JSON.stringify({ id: 'USR-1234', username: 'john.doe@example.com', name: 'John Doe', roles: ['USER', 'ADMIN'], active: true }),
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 1,
    thread_name: 'http-nio-8080-exec-5',
    entered_at: 5022000000,
    exited_at: 5045000000,
    duration_nanos: 23_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-040', class_name: 'com.example.auth.UserService', method_name: 'authenticateUser', status: 'OK', duration_nanos: 89_000_000 },
    children_summary: [],
  },
  'span-043': {
    trace_id: 'trace-005-ef123456',
    span_id: 'span-043',
    parent_span_id: 'span-040',
    class_name: 'com.example.auth.TokenService',
    method_name: 'generateToken',
    param_types: ['com.example.auth.User'],
    param_names: ['user'],
    args: [{ id: 'USR-1234', username: 'john.doe@example.com', roles: ['USER', 'ADMIN'] }],
    return_value: '"eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3ItMTIzNCJ9.sig"',
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 1,
    thread_name: 'http-nio-8080-exec-5',
    entered_at: 5047000000,
    exited_at: 5055000000,
    duration_nanos: 8_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-040', class_name: 'com.example.auth.UserService', method_name: 'authenticateUser', status: 'OK', duration_nanos: 89_000_000 },
    children_summary: [],
  },
  'span-044': {
    trace_id: 'trace-005-ef123456',
    span_id: 'span-044',
    parent_span_id: 'span-040',
    class_name: 'com.example.auth.SessionManager',
    method_name: 'createSession',
    param_types: ['java.lang.String', 'java.lang.String'],
    param_names: ['userId', 'token'],
    args: ['USR-1234', 'eyJhbGciOiJSUzI1NiJ9...'],
    return_value: JSON.stringify({ sessionId: 'sess_abc123', expiresAt: '2024-03-01T13:00:00Z' }),
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 1,
    thread_name: 'http-nio-8080-exec-5',
    entered_at: 5057000000,
    exited_at: 5092000000,
    duration_nanos: 35_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-040', class_name: 'com.example.auth.UserService', method_name: 'authenticateUser', status: 'OK', duration_nanos: 89_000_000 },
    children_summary: [
      { span_id: 'span-045', class_name: 'com.example.cache.RedisClient', method_name: 'set', status: 'OK', duration_nanos: 12_000_000 },
    ],
  },
  'span-045': {
    trace_id: 'trace-005-ef123456',
    span_id: 'span-045',
    parent_span_id: 'span-044',
    class_name: 'com.example.cache.RedisClient',
    method_name: 'set',
    param_types: ['java.lang.String', 'java.lang.String', 'long'],
    param_names: ['key', 'value', 'ttlSeconds'],
    args: ['session:USR-1234', '{"token":"eyJ...","userId":"USR-1234"}', 3600],
    return_value: '"void"',
    status: 'OK',
    exception_type: null,
    exception_message: null,
    exception_stack: null,
    depth: 2,
    thread_name: 'http-nio-8080-exec-5',
    entered_at: 5060000000,
    exited_at: 5072000000,
    duration_nanos: 12_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-044', class_name: 'com.example.auth.SessionManager', method_name: 'createSession', status: 'OK', duration_nanos: 35_000_000 },
    children_summary: [],
  },
  // Trace 6 spans (timeout ERROR)
  'span-050': {
    trace_id: 'trace-006-f1234567',
    span_id: 'span-050',
    parent_span_id: null,
    class_name: 'com.example.search.SearchService',
    method_name: 'executeSearch',
    param_types: ['com.example.search.SearchQuery'],
    param_names: ['query'],
    args: [
      {
        queryString: 'wireless bluetooth headphones',
        filters: { category: 'electronics', priceRange: { min: 50, max: 300 }, inStock: true },
        pagination: { page: 1, size: 20 },
        sort: { field: 'relevance', direction: 'DESC' },
      },
    ],
    return_value: null,
    status: 'ERROR',
    exception_type: 'java.net.SocketTimeoutException',
    exception_message: 'Connect timed out after 5000ms',
    exception_stack: `java.net.SocketTimeoutException: Connect timed out after 5000ms
\tat java.net.SocksSocketImpl.readSocksReply(SocksSocketImpl.java:131)
\tat java.net.SocksSocketImpl.connect(SocksSocketImpl.java:460)
\tat org.elasticsearch.client.RestClient.performRequest(RestClient.java:253)
\tat com.example.search.ElasticSearchClient.query(ElasticSearchClient.java:94)
\tat com.example.search.SearchService.executeSearch(SearchService.java:38)
\tat sun.reflect.NativeMethodAccessorImpl.invoke0(Native Method)
\tat org.springframework.web.servlet.FrameworkServlet.service(FrameworkServlet.java:897)`,
    depth: 0,
    thread_name: 'http-nio-8080-exec-6',
    entered_at: 6000000000,
    exited_at: 11230000000,
    duration_nanos: 5_230_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: null,
    children_summary: [
      { span_id: 'span-051', class_name: 'com.example.search.ElasticSearchClient', method_name: 'query', status: 'ERROR', duration_nanos: 5_100_000_000 },
    ],
  },
  'span-051': {
    trace_id: 'trace-006-f1234567',
    span_id: 'span-051',
    parent_span_id: 'span-050',
    class_name: 'com.example.search.ElasticSearchClient',
    method_name: 'query',
    param_types: ['java.lang.String', 'java.util.Map'],
    param_names: ['index', 'queryParams'],
    args: ['products', { queryString: 'wireless bluetooth headphones', filters: { category: 'electronics' } }],
    return_value: null,
    status: 'ERROR',
    exception_type: 'java.net.SocketTimeoutException',
    exception_message: 'Connect timed out after 5000ms',
    exception_stack: `java.net.SocketTimeoutException: Connect timed out after 5000ms
\tat java.net.SocksSocketImpl.readSocksReply(SocksSocketImpl.java:131)
\tat org.elasticsearch.client.RestClient.performRequest(RestClient.java:253)
\tat com.example.search.ElasticSearchClient.query(ElasticSearchClient.java:94)`,
    depth: 1,
    thread_name: 'http-nio-8080-exec-6',
    entered_at: 6050000000,
    exited_at: 11150000000,
    duration_nanos: 5_100_000_000,
    truncated: false,
    raw_enter: null,
    raw_exit: null,
    parent: { span_id: 'span-050', class_name: 'com.example.search.SearchService', method_name: 'executeSearch', status: 'ERROR', duration_nanos: 5_230_000_000 },
    children_summary: [],
  },
};

// ─── Mock Domain Keys ──────────────────────────────────────────

let mockDomainKeys: DomainKeyResponse[] = [
  { key_name: 'customerId', aliases: ['customer_id', 'cust_id'] },
  { key_name: 'orderId', aliases: ['order_id'] },
  { key_name: 'userId', aliases: ['user_id', 'uid'] },
  { key_name: 'sku', aliases: ['product_sku', 'item_sku'] },
];

// ─── Mock Bridge Implementation ────────────────────────────────

const deletedTraceIds = new Set<string>();
let mockCollections: CollectionResponse[] = [];
let mockCollectionCounter = 0;

class MockBridge implements Bridge {
  async openFileDialog(): Promise<string | null> {
    return '/Users/dev/logs/app-server-2024-03-01.log';
  }

  async loadFile(_filePath: string): Promise<LoadResponse> {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    return {
      trace_count: 6,
      span_count: 42,
      trace_ids: mockTraces.map((t) => t.trace_id),
      skipped_count: 3,
    };
  }

  async listTraces(tags?: string[]): Promise<TraceSummary[]> {
    const base = mockTraces.filter((t) => !deletedTraceIds.has(t.trace_id));
    if (!tags || tags.length === 0) return [...base];
    return base.filter((t) => {
      if (!t.tags) return false;
      return tags.some((tag) => tag in t.tags!);
    });
  }

  async getTraceTree(traceId: string): Promise<TraceTree> {
    const tree = mockTrees[traceId];
    if (!tree) throw new Error(`Trace not found: ${traceId}`);
    return tree;
  }

  async getSpanDetail(_traceId: string, spanId: string): Promise<SpanDetailResponse> {
    const detail = mockSpanDetails[spanId];
    if (!detail) throw new Error(`Span not found: ${spanId}`);
    return detail;
  }

  async deleteTrace(traceId: string): Promise<void> {
    deletedTraceIds.add(traceId);
  }

  async clearTraces(): Promise<void> {
    deletedTraceIds.clear();
    mockCollections = [];
    mockCollectionCounter = 0;
  }

  async listDomainKeys(): Promise<DomainKeyResponse[]> {
    return [...mockDomainKeys];
  }

  async addDomainKey(request: DomainKeyRequest): Promise<DomainKeyResponse> {
    const existing = mockDomainKeys.find((k) => k.key_name === request.key_name);
    if (existing) {
      existing.aliases = request.aliases || [];
      return { ...existing };
    }
    const newKey: DomainKeyResponse = {
      key_name: request.key_name,
      aliases: request.aliases || [],
    };
    mockDomainKeys.push(newKey);
    return { ...newKey };
  }

  async removeDomainKey(keyName: string): Promise<void> {
    mockDomainKeys = mockDomainKeys.filter((k) => k.key_name !== keyName);
  }

  async reExtractDomainKeys(): Promise<ReExtractResponse> {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return {
      traces_processed: 6,
      keys_found: { customerId: 3, orderId: 4, userId: 2, sku: 1 },
    };
  }

  async listCollections(): Promise<CollectionResponse[]> {
    return [...mockCollections];
  }

  async createCollection(request: CreateCollectionRequest): Promise<CollectionResponse> {
    mockCollectionCounter++;
    const col: CollectionResponse = {
      collection_id: `col-mock-${mockCollectionCounter}`,
      name: request.name,
      file_name: request.file_name || '',
      trace_ids: request.trace_ids || [],
      span_count: request.span_count || 0,
      skipped_count: request.skipped_count || 0,
    };
    mockCollections.push(col);
    return { ...col };
  }

  async renameCollection(collectionId: string, name: string): Promise<CollectionResponse> {
    const col = mockCollections.find((c) => c.collection_id === collectionId);
    if (!col) throw new Error(`Collection not found: ${collectionId}`);
    col.name = name;
    return { ...col };
  }

  async deleteCollection(collectionId: string): Promise<DeleteCollectionResponse> {
    const col = mockCollections.find((c) => c.collection_id === collectionId);
    if (!col) return { deleted_trace_ids: [] };

    const traceIds = col.trace_ids;
    mockCollections = mockCollections.filter((c) => c.collection_id !== collectionId);

    // Find orphaned traces
    const deletedTraceIds: string[] = [];
    for (const tid of traceIds) {
      const inOther = mockCollections.some((c) => c.trace_ids.includes(tid));
      if (!inOther) {
        deletedTraceIds.push(tid);
      }
    }
    return { deleted_trace_ids: deletedTraceIds };
  }

  async addTracesToCollection(collectionId: string, traceIds: string[]): Promise<void> {
    const col = mockCollections.find((c) => c.collection_id === collectionId);
    if (!col) return;
    for (const tid of traceIds) {
      if (!col.trace_ids.includes(tid)) {
        col.trace_ids.push(tid);
      }
    }
  }

  async removeTraceFromCollection(
    collectionId: string,
    traceId: string
  ): Promise<RemoveTraceFromCollectionResponse> {
    const col = mockCollections.find((c) => c.collection_id === collectionId);
    if (!col) return { trace_deleted: false };
    col.trace_ids = col.trace_ids.filter((tid) => tid !== traceId);

    const inOther = mockCollections.some((c) => c.trace_ids.includes(traceId));
    return { trace_deleted: !inOther };
  }
}

export const mockBridge = new MockBridge();
