int factorial(int n) {
    if (n <= 1) {
        return 1;
    }
    return n * factorial(n - 1);
}

int max(int a, int b) {
    if (a > b) {
        return a;
    } else {
        return b;
    }
}

int sum(int n) {
    int total = 0;
    for (int i = 1; i <= n; i++) {
        total = total + i;
    }
    return total;
}

int fibonacci(int n) {
    if (n <= 0) return 0;
    if (n == 1) return 1;
    return fibonacci(n - 1) + fibonacci(n - 2);
}

int main() {
    int x = 10;
    int y = 20;
    int z = max(x, y);
    
    int result = factorial(5);
    int total = sum(100);
    int fib = fibonacci(10);
    
    int count = 0;
    while (count < 5) {
        count++;
    }
    
    return 0;
}
