"""
AlgoMentor AI — Ask & Animate Service (ChatGPT-Style Conversational Tutor + Live Trace)
Combines RAG / LLM conversational answers with real execution tracing (`ai_service.visualize_code`).
"""
from __future__ import annotations

import json
import re
from typing import Any, Dict, Optional

import httpx

from core.config import settings
from schemas.ai import CodeVisualizationRequest
from services.ai_service import ai_service
from services.rag_service import rag_service


_DSA_TEMPLATES: Dict[str, Dict[str, Any]] = {
    "two_sum": {
        "algorithm_name": "Two Sum (Hash Map Lookup)",
        "input_data": "2, 7, 11, 15",
        "target": 9,
        "answer": (
            "**Two Sum (Optimal O(n) Hash Map Approach)**\n\n"
            "Instead of checking all pairs in $O(n^2)$ time, we scan the array once and store each visited value's index in a Hash Map (`seen`). "
            "For each element `x`, we compute `complement = target - x` and check if `complement` is already in `seen` in $O(1)$ average time.\n\n"
            "- **Time Complexity:** `O(n)`\n"
            "- **Space Complexity:** `O(n)`"
        ),
        "code": {
            "python": (
                "def two_sum(arr, target=9):\n"
                "    seen = {}\n"
                "    for i, x in enumerate(arr):\n"
                "        comp = target - x\n"
                "        if comp in seen:\n"
                "            return [seen[comp], i]\n"
                "        seen[x] = i\n"
                "    return []"
            ),
            "cpp": (
                "#include <vector>\n"
                "#include <unordered_map>\n"
                "using namespace std;\n"
                "vector<int> twoSum(vector<int>& arr, int target) {\n"
                "    unordered_map<int, int> mp;\n"
                "    for (int i = 0; i < (int)arr.size(); i++) {\n"
                "        int complement = target - arr[i];\n"
                "        if (mp.find(complement) != mp.end()) return {mp[complement], i};\n"
                "        mp[arr[i]] = i;\n"
                "    }\n"
                "    return {};\n"
                "}"
            ),
            "java": (
                "import java.util.*;\n"
                "class Solution {\n"
                "    public static int[] twoSum(int[] arr, int target) {\n"
                "        Map<Integer, Integer> map = new HashMap<>();\n"
                "        for (int i = 0; i < arr.length; i++) {\n"
                "            int complement = target - arr[i];\n"
                "            if (map.containsKey(complement)) return new int[]{map.get(complement), i};\n"
                "            map.put(arr[i], i);\n"
                "        }\n"
                "        return new int[]{};\n"
                "    }\n"
                "}"
            ),
        },
    },
    "binary_search": {
        "algorithm_name": "Binary Search",
        "input_data": "3, 7, 12, 19, 24, 31",
        "target": 19,
        "answer": (
            "**Binary Search (Monotonic Halving)**\n\n"
            "Because the array is sorted, we maintain an inclusive search interval `[left, right]` and probe `mid = left + (right - left) // 2`. "
            "If `arr[mid] < target`, we advance `left = mid + 1` (strictly shrinking the interval); if `arr[mid] > target`, we set `right = mid - 1`.\n\n"
            "- **Time Complexity:** `O(log n)`\n"
            "- **Space Complexity:** `O(1)`"
        ),
        "code": {
            "python": (
                "def binary_search(arr, target=19):\n"
                "    left, right = 0, len(arr) - 1\n"
                "    while left <= right:\n"
                "        mid = left + (right - left) // 2\n"
                "        if arr[mid] == target:\n"
                "            return mid\n"
                "        elif arr[mid] < target:\n"
                "            left = mid + 1\n"
                "        else:\n"
                "            right = mid - 1\n"
                "    return -1"
            ),
            "cpp": (
                "#include <vector>\n"
                "using namespace std;\n"
                "int binarySearch(vector<int>& arr, int target) {\n"
                "    int left = 0, right = (int)arr.size() - 1;\n"
                "    while (left <= right) {\n"
                "        int mid = left + (right - left) / 2;\n"
                "        if (arr[mid] == target) return mid;\n"
                "        if (arr[mid] < target) left = mid + 1;\n"
                "        else right = mid - 1;\n"
                "    }\n"
                "    return -1;\n"
                "}"
            ),
            "java": (
                "class Solution {\n"
                "    public static int binarySearch(int[] arr, int target) {\n"
                "        int left = 0, right = arr.length - 1;\n"
                "        while (left <= right) {\n"
                "            int mid = left + (right - left) / 2;\n"
                "            if (arr[mid] == target) return mid;\n"
                "            if (arr[mid] < target) left = mid + 1;\n"
                "            else right = mid - 1;\n"
                "        }\n"
                "        return -1;\n"
                "    }\n"
                "}"
            ),
        },
    },
    "array_insertion": {
        "algorithm_name": "Array Insertion (Right-to-Left Shift)",
        "input_data": "10, 20, 30, 40, 50",
        "target": 25,
        "answer": (
            "**Array Insertion (Why Right-to-Left Shifting Matters)**\n\n"
            "To insert `value = 25` at 1-based `position = 3` (index `2`) without overwriting existing elements, we shift elements **from right to left** (`i = n` down to `position`). "
            "Each step copies `arr[i - 1]` into `arr[i]` before `arr[i - 1]` is overwritten.\n\n"
            "- **Time Complexity:** `O(n)`\n"
            "- **Space Complexity:** `O(1)`"
        ),
        "code": {
            "python": (
                "def insert_at(arr):\n"
                "    n = len(arr)\n"
                "    position = 3\n"
                "    value = 25\n"
                "    arr.append(0)\n"
                "    for i in range(n, position - 1, -1):\n"
                "        arr[i] = arr[i - 1]\n"
                "    arr[position - 1] = value\n"
                "    return arr"
            ),
            "cpp": (
                "int arr[100] = {10, 20, 30, 40, 50};\n"
                "int n = 5;\n"
                "int position = 3;\n"
                "int value = 25;\n"
                "for (int i = n; i >= position; i--) {\n"
                "    arr[i] = arr[i - 1];\n"
                "}\n"
                "arr[position - 1] = value;\n"
                "n++;"
            ),
            "java": (
                "class Solution {\n"
                "    public static void insert(int[] arr, int n, int position, int value) {\n"
                "        for (int i = n; i >= position; i--) {\n"
                "            arr[i] = arr[i - 1];\n"
                "        }\n"
                "        arr[position - 1] = value;\n"
                "    }\n"
                "}"
            ),
        },
    },
    "insertion_sort": {
        "algorithm_name": "Insertion Sort",
        "input_data": "8, 3, 7, 2, 5",
        "target": None,
        "answer": (
            "**Insertion Sort (Growing Sorted Prefix)**\n\n"
            "We maintain a sorted prefix `arr[0..i-1]`, pick `key = arr[i]`, and shift larger elements right until we find the exact spot to insert `key`.\n\n"
            "- **Time Complexity:** `O(n²)` worst case, `O(n)` nearly sorted\n"
            "- **Space Complexity:** `O(1)`"
        ),
        "code": {
            "python": (
                "def insertion_sort(arr):\n"
                "    for i in range(1, len(arr)):\n"
                "        key = arr[i]\n"
                "        j = i - 1\n"
                "        while j >= 0 and arr[j] > key:\n"
                "            arr[j + 1] = arr[j]\n"
                "            j -= 1\n"
                "        arr[j + 1] = key\n"
                "    return arr"
            ),
            "cpp": (
                "#include <vector>\n"
                "using namespace std;\n"
                "void insertionSort(vector<int>& arr) {\n"
                "    for (int i = 1; i < (int)arr.size(); i++) {\n"
                "        int key = arr[i], j = i - 1;\n"
                "        while (j >= 0 && arr[j] > key) {\n"
                "            arr[j + 1] = arr[j];\n"
                "            j--;\n"
                "        }\n"
                "        arr[j + 1] = key;\n"
                "    }\n"
                "}"
            ),
            "java": (
                "class Solution {\n"
                "    public static void insertionSort(int[] arr) {\n"
                "        for (int i = 1; i < arr.length; i++) {\n"
                "            int key = arr[i], j = i - 1;\n"
                "            while (j >= 0 && arr[j] > key) {\n"
                "                arr[j + 1] = arr[j];\n"
                "                j--;\n"
                "            }\n"
                "            arr[j + 1] = key;\n"
                "        }\n"
                "    }\n"
                "}"
            ),
        },
    },
    "bubble_sort": {
        "algorithm_name": "Bubble Sort",
        "input_data": "8, 3, 7, 2, 5",
        "target": None,
        "answer": (
            "**Bubble Sort (Adjacent Swaps)**\n\n"
            "On each pass, adjacent out-of-order elements are swapped so the largest remaining element bubbles to the end of the unsorted region.\n\n"
            "- **Time Complexity:** `O(n²)`\n"
            "- **Space Complexity:** `O(1)`"
        ),
        "code": {
            "python": (
                "def bubble_sort(arr):\n"
                "    n = len(arr)\n"
                "    for i in range(n):\n"
                "        for j in range(0, n - i - 1):\n"
                "            if arr[j] > arr[j + 1]:\n"
                "                arr[j], arr[j + 1] = arr[j + 1], arr[j]\n"
                "    return arr"
            ),
            "cpp": (
                "#include <vector>\n"
                "#include <algorithm>\n"
                "using namespace std;\n"
                "void bubbleSort(vector<int>& arr) {\n"
                "    int n = arr.size();\n"
                "    for (int i = 0; i < n; i++)\n"
                "        for (int j = 0; j < n - i - 1; j++)\n"
                "            if (arr[j] > arr[j + 1]) swap(arr[j], arr[j + 1]);\n"
                "}"
            ),
            "java": (
                "class Solution {\n"
                "    public static void bubbleSort(int[] arr) {\n"
                "        int n = arr.length;\n"
                "        for (int i = 0; i < n; i++)\n"
                "            for (int j = 0; j < n - i - 1; j++)\n"
                "                if (arr[j] > arr[j + 1]) {\n"
                "                    int t = arr[j]; arr[j] = arr[j + 1]; arr[j + 1] = t;\n"
                "                }\n"
                "    }\n"
                "}"
            ),
        },
    },
    "reverse_array": {
        "algorithm_name": "Two-Pointer Array Reversal",
        "input_data": "1, 2, 3, 4, 5, 6",
        "target": None,
        "answer": (
            "**In-Place Array Reversal (Two Pointers)**\n\n"
            "Place `left` at `0` and `right` at `n - 1`. Swap `arr[left]` and `arr[right]` while `left < right`, moving both pointers inward.\n\n"
            "- **Time Complexity:** `O(n)`\n"
            "- **Space Complexity:** `O(1)`"
        ),
        "code": {
            "python": (
                "def reverse_array(arr):\n"
                "    left, right = 0, len(arr) - 1\n"
                "    while left < right:\n"
                "        arr[left], arr[right] = arr[right], arr[left]\n"
                "        left += 1\n"
                "        right -= 1\n"
                "    return arr"
            ),
            "cpp": (
                "#include <vector>\n"
                "#include <algorithm>\n"
                "using namespace std;\n"
                "void reverseArray(vector<int>& arr) {\n"
                "    int left = 0, right = (int)arr.size() - 1;\n"
                "    while (left < right) {\n"
                "        swap(arr[left], arr[right]);\n"
                "        left++; right--;\n"
                "    }\n"
                "}"
            ),
            "java": (
                "class Solution {\n"
                "    public static void reverseArray(int[] arr) {\n"
                "        int left = 0, right = arr.length - 1;\n"
                "        while (left < right) {\n"
                "            int t = arr[left]; arr[left] = arr[right]; arr[right] = t;\n"
                "            left++; right--;\n"
                "        }\n"
                "    }\n"
                "}"
            ),
        },
    },
    "stack": {
        "algorithm_name": "Stack Operations (LIFO)",
        "input_data": "10, 20, 30, 40",
        "target": None,
        "answer": (
            "**Stack (Last-In, First-Out)**\n\n"
            "Elements are pushed onto and popped from the `top` of the stack in $O(1)$ time. "
            "Stacks power DFS, recursion call frames, parentheses matching, and monotonic stack problems.\n\n"
            "- **Time Complexity:** `O(1)` per push/pop\n"
            "- **Space Complexity:** `O(n)`"
        ),
        "code": {
            "python": (
                "def stack_demo(arr):\n"
                "    stack = []\n"
                "    for x in arr:\n"
                "        stack.append(x)  # push\n"
                "    top = stack.pop()\n"
                "    return stack"
            ),
            "cpp": (
                "#include <stack>\n"
                "#include <vector>\n"
                "using namespace std;\n"
                "void stackDemo(vector<int>& arr) {\n"
                "    stack<int> st;\n"
                "    for (int x : arr) st.push(x);\n"
                "    if (!st.empty()) st.pop();\n"
                "}"
            ),
            "java": (
                "import java.util.*;\n"
                "class Solution {\n"
                "    public static void stackDemo(int[] arr) {\n"
                "        Stack<Integer> st = new Stack<>();\n"
                "        for (int x : arr) st.push(x);\n"
                "        if (!st.isEmpty()) st.pop();\n"
                "    }\n"
                "}"
            ),
        },
    },
    "queue": {
        "algorithm_name": "Queue Operations (FIFO)",
        "input_data": "10, 20, 30, 40",
        "target": None,
        "answer": (
            "**Queue (First-In, First-Out)**\n\n"
            "Elements enter at the `rear` (`enqueue`) and leave from the `front` (`dequeue`) in $O(1)$ time. "
            "Queues power Breadth-First Search (BFS), level-order tree traversal, and sliding window buffers.\n\n"
            "- **Time Complexity:** `O(1)` per enqueue/dequeue\n"
            "- **Space Complexity:** `O(n)`"
        ),
        "code": {
            "python": (
                "def queue_demo(arr):\n"
                "    q = []\n"
                "    for x in arr:\n"
                "        q.append(x)   # enqueue\n"
                "    front = q.pop(0)\n"
                "    return q"
            ),
            "cpp": (
                "#include <queue>\n"
                "#include <vector>\n"
                "using namespace std;\n"
                "void queueDemo(vector<int>& arr) {\n"
                "    queue<int> q;\n"
                "    for (int x : arr) q.push(x);\n"
                "    if (!q.empty()) q.pop();\n"
                "}"
            ),
            "java": (
                "import java.util.*;\n"
                "class Solution {\n"
                "    public static void queueDemo(int[] arr) {\n"
                "        Queue<Integer> q = new LinkedList<>();\n"
                "        for (int x : arr) q.offer(x);\n"
                "        if (!q.isEmpty()) q.poll();\n"
                "    }\n"
                "}"
            ),
        },
    },
    "matrix_dp": {
        "algorithm_name": "2D Grid DP (Unique Paths)",
        "input_data": "3, 4",
        "target": None,
        "answer": (
            "**2D Matrix Dynamic Programming (Unique Paths)**\n\n"
            "Each cell `dp[i][j]` equals the sum of paths from above `dp[i-1][j]` and from the left `dp[i][j-1]`. "
            "The top row and left column are initialized to `1` as base cases.\n\n"
            "- **Time Complexity:** `O(m × n)`\n"
            "- **Space Complexity:** `O(m × n)`"
        ),
        "code": {
            "python": (
                "def unique_paths(dims):\n"
                "    m = max(2, min(4, dims[0])) if len(dims) >= 1 else 3\n"
                "    n = max(2, min(5, dims[1])) if len(dims) >= 2 else 4\n"
                "    dp = [[1] * n for _ in range(m)]\n"
                "    for i in range(1, m):\n"
                "        for j in range(1, n):\n"
                "            dp[i][j] = dp[i - 1][j] + dp[i][j - 1]\n"
                "    return dp[m - 1][n - 1]"
            ),
            "cpp": (
                "#include <vector>\n"
                "using namespace std;\n"
                "int uniquePaths(int m, int n) {\n"
                "    vector<vector<int>> dp(m, vector<int>(n, 1));\n"
                "    for (int i = 1; i < m; i++)\n"
                "        for (int j = 1; j < n; j++)\n"
                "            dp[i][j] = dp[i - 1][j] + dp[i][j - 1];\n"
                "    return dp[m - 1][n - 1];\n"
                "}"
            ),
            "java": (
                "class Solution {\n"
                "    public static int uniquePaths(int m, int n) {\n"
                "        int[][] dp = new int[m][n];\n"
                "        for (int i = 0; i < m; i++) dp[i][0] = 1;\n"
                "        for (int j = 0; j < n; j++) dp[0][j] = 1;\n"
                "        for (int i = 1; i < m; i++)\n"
                "            for (int j = 1; j < n; j++)\n"
                "                dp[i][j] = dp[i - 1][j] + dp[i][j - 1];\n"
                "        return dp[m - 1][n - 1];\n"
                "    }\n"
                "}"
            ),
        },
    },
    "intersection": {
        "algorithm_name": "Intersection of Two Arrays",
        "input_data": "1, 2, 2, 1",
        "target": None,
        "answer": (
            "**Intersection of Two Arrays (Hash Set Lookup)**\n\n"
            "Store all elements of the first array in a Hash Set `seen`, then iterate through the second array. "
            "Whenever an element exists in `seen`, add it to the result (and remove from `seen` to avoid duplicates).\n\n"
            "- **Time Complexity:** `O(n + m)`\n"
            "- **Space Complexity:** `O(min(n, m))`"
        ),
        "code": {
            "python": (
                "def intersection(nums1):\n"
                "    nums2 = [2, 2, 3]\n"
                "    seen = set(nums1)\n"
                "    res = []\n"
                "    for x in nums2:\n"
                "        if x in seen:\n"
                "            res.append(x)\n"
                "            seen.remove(x)\n"
                "    return res"
            ),
            "cpp": (
                "#include <vector>\n"
                "#include <unordered_set>\n"
                "using namespace std;\n"
                "vector<int> intersection(vector<int>& nums1, vector<int>& nums2) {\n"
                "    unordered_set<int> s(nums1.begin(), nums1.end());\n"
                "    vector<int> res;\n"
                "    for (int x : nums2) {\n"
                "        if (s.erase(x)) res.push_back(x);\n"
                "    }\n"
                "    return res;\n"
                "}"
            ),
            "java": (
                "import java.util.*;\n"
                "class Solution {\n"
                "    public static List<Integer> intersection(int[] nums1, int[] nums2) {\n"
                "        Set<Integer> s = new HashSet<>();\n"
                "        for (int x : nums1) s.add(x);\n"
                "        List<Integer> res = new ArrayList<>();\n"
                "        for (int x : nums2) {\n"
                "            if (s.remove(x)) res.add(x);\n"
                "        }\n"
                "        return res;\n"
                "    }\n"
                "}"
            ),
        },
    },
}


def _detect_language_intent(query: str, default_lang: str) -> str:
    q = query.lower()
    if re.search(r"\b(c\+\+|cpp|cplusplus)\b", q) or "c++" in q:
        return "cpp"
    if re.search(r"\bjava\b", q) and "javascript" not in q:
        return "java"
    if re.search(r"\b(python|py|python3)\b", q):
        return "python"
    return default_lang if default_lang in ("python", "cpp", "java") else "python"


def _extract_input_and_target(query: str) -> tuple[Optional[str], Optional[int]]:
    arr_match = re.search(r"[\[{]\s*(-?\d+(?:\s*,\s*-?\d+)+)\s*[\]}]", query)
    inp = arr_match.group(1) if arr_match else None
    tgt_match = re.search(r"\btarget\s*(?:=|is|:)?\s*(-?\d+)\b", query, re.I)
    tgt = int(tgt_match.group(1)) if tgt_match else None
    return inp, tgt


_SESSION_STATE: Dict[str, Dict[str, Any]] = {}


def _match_template(query: str) -> Optional[tuple[str, Dict[str, Any]]]:
    q = query.lower()
    if any(k in q for k in ("two sum", "twosum", "pair sum", "complement")):
        return "two_sum", _DSA_TEMPLATES["two_sum"]
    if any(k in q for k in ("intersection", "common element")):
        return "intersection", _DSA_TEMPLATES["intersection"]
    if any(k in q for k in ("stack", "lifo", "push", "pop")):
        return "stack", _DSA_TEMPLATES["stack"]
    if any(k in q for k in ("queue", "fifo", "enqueue", "dequeue", "bfs")):
        return "queue", _DSA_TEMPLATES["queue"]
    if any(k in q for k in ("unique path", "2d dp", "matrix", "grid dp")):
        return "matrix_dp", _DSA_TEMPLATES["matrix_dp"]
    if any(k in q for k in ("binary search", "bsearch", "sorted search", "left = mid")):
        return "binary_search", _DSA_TEMPLATES["binary_search"]
    if any(k in q for k in ("insert", "shift right", "array insertion")):
        if "insertion sort" in q:
            return "insertion_sort", _DSA_TEMPLATES["insertion_sort"]
        return "array_insertion", _DSA_TEMPLATES["array_insertion"]
    if "insertion sort" in q:
        return "insertion_sort", _DSA_TEMPLATES["insertion_sort"]
    if any(k in q for k in ("bubble", "sort")):
        return "bubble_sort", _DSA_TEMPLATES["bubble_sort"]
    if any(k in q for k in ("reverse", "two pointer", "palindrome")):
        return "reverse_array", _DSA_TEMPLATES["reverse_array"]
    return None


async def _ask_llm_solution(query: str, language: str) -> Optional[Dict[str, Any]]:
    prompt = (
        f"You are AlgoMentor, an expert DSA mentor. A student asks: {query}\n"
        f"Target language: {language}.\n"
        "Return strict JSON with keys:\n"
        "- answer: clear 2-3 paragraph explanation with Time & Space complexity\n"
        "- algorithm_name: short title\n"
        "- code: clean runnable function in the requested language (e.g. `def solve(arr, ...):` for Python)\n"
        "- input_data: comma-separated sample integer array like '2, 7, 11, 15'\n"
        "- target: integer target if applicable, else null"
    )
    gemini_key = (settings.GEMINI_API_KEY or "").strip()
    if gemini_key:
        candidate_models = []
        for m in (settings.GEMINI_MODEL, "gemini-2.5-flash", "gemini-flash-latest"):
            if m and m not in candidate_models:
                candidate_models.append(m)
        for model in candidate_models:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={gemini_key}"
            try:
                async with httpx.AsyncClient(timeout=18.0) as client:
                    res = await client.post(
                        url,
                        json={
                            "contents": [{"parts": [{"text": prompt}]}],
                            "generationConfig": {"temperature": 0.2, "responseMimeType": "application/json"},
                        },
                    )
                    if res.status_code == 200:
                        text = res.json()["candidates"][0]["content"]["parts"][0]["text"]
                        data = json.loads(text)
                        data["provider_used"] = f"gemini ({model})"
                        return data
                    if res.status_code != 404:
                        break
            except Exception:
                pass

    groq_key = (settings.GROQ_API_KEY or "").strip()
    if groq_key:
        for gmodel in (settings.GROQ_MODEL or "openai/gpt-oss-20b", "openai/gpt-oss-20b"):
            try:
                async with httpx.AsyncClient(timeout=18.0) as client:
                    res = await client.post(
                        "https://api.groq.com/openai/v1/chat/completions",
                        headers={"Authorization": f"Bearer {groq_key}", "Content-Type": "application/json"},
                        json={
                            "model": gmodel,
                            "messages": [
                                {"role": "system", "content": "Output valid JSON only."},
                                {"role": "user", "content": prompt},
                            ],
                            "temperature": 0.2,
                            "response_format": {"type": "json_object"},
                        },
                    )
                    if res.status_code == 200:
                        text = res.json()["choices"][0]["message"]["content"]
                        data = json.loads(text)
                        data["provider_used"] = f"groq ({gmodel})"
                        return data
            except Exception:
                pass
    return None


def _extract_code_block(text: str) -> Optional[str]:
    m = re.search(r"```(?:\w+)?\n(.*?)```", text, re.S)
    return m.group(1).strip() if m else None


async def ask_and_animate(
    query: str,
    language: str = "python",
    mode: str = "solution",
    session_id: str = "mentor-chat",
    code: Optional[str] = None,
    input_data: Optional[str] = None,
    target: Optional[int] = None,
) -> Dict[str, Any]:
    req_lang = language.lower() if language.lower() in ("python", "cpp", "java") else "python"
    lang = _detect_language_intent(query, req_lang)
    q_inp, q_tgt = _extract_input_and_target(query)
    prev_state = _SESSION_STATE.get(session_id, {})

    answer = ""
    alg_name = prev_state.get("algorithm_name") or "AI Mentor Walkthrough"
    # Only reuse previous code if the language did NOT change
    same_lang = prev_state.get("language", lang) == lang
    sol_code = code if same_lang else None
    inp = q_inp or input_data or prev_state.get("input_data")
    tgt = q_tgt if q_tgt is not None else (target if target is not None else prev_state.get("target"))
    provider_used = "rag-deterministic"
    matched_key: Optional[str] = None

    if mode == "socratic":
        rag_res = await rag_service.explain_with_rag(
            query=query,
            session_id=session_id,
            code=sol_code,
            mode="socratic",
        )
        answer = rag_res.get("answer") or "Think about the loop invariant and boundary conditions."
        provider_used = rag_res.get("provider_used", "rag-deterministic")
        alg_name = rag_res.get("active_topic") or "Socratic Guide"
        if not sol_code:
            sol_code = _extract_code_block(answer)
    else:
        # Enrich follow-up queries with previous topic context for LLM
        effective_query = query
        if prev_state.get("algorithm_name") and len(query.split()) <= 8 and not _match_template(query):
            effective_query = f"For {prev_state['algorithm_name']}: {query}"

        llm_res = await _ask_llm_solution(effective_query, lang)
        if llm_res and llm_res.get("code"):
            answer = str(llm_res.get("answer") or "")
            sol_code = str(llm_res["code"])
            alg_name = str(llm_res.get("algorithm_name") or alg_name)
            inp = q_inp or llm_res.get("input_data") or inp or "2, 7, 11, 15"
            tgt = q_tgt if q_tgt is not None else (llm_res.get("target") if llm_res.get("target") is not None else tgt)
            provider_used = str(llm_res.get("provider_used") or "llm")
        else:
            matched = _match_template(query)
            if not matched and prev_state.get("template_key") in _DSA_TEMPLATES:
                # Follow-up like "can you give me in c++" or "try with [1, 5, 3]"
                matched = (prev_state["template_key"], _DSA_TEMPLATES[prev_state["template_key"]])

            if matched:
                matched_key, tmpl = matched
                lang_label = {"python": "Python", "cpp": "C++", "java": "Java"}[lang]
                answer = f"**{tmpl['algorithm_name']} ({lang_label})**\n\n{tmpl['answer']}"
                sol_code = tmpl["code"].get(lang, tmpl["code"]["python"])
                alg_name = tmpl["algorithm_name"]
                inp = q_inp or tmpl["input_data"]
                tgt = q_tgt if q_tgt is not None else tmpl["target"]
                provider_used = "algomentor-curated"
            else:
                rag_res = await rag_service.explain_with_rag(
                    query=effective_query,
                    session_id=session_id,
                    code=sol_code,
                    mode="solution",
                )
                answer = rag_res.get("answer") or "Here is a step-by-step trace of the requested pattern."
                provider_used = rag_res.get("provider_used", "rag-deterministic")
                sol_code = sol_code or _extract_code_block(answer) or _DSA_TEMPLATES["binary_search"]["code"][lang]
                inp = inp or "3, 7, 12, 19, 24, 31"
                tgt = tgt if tgt is not None else 19

    _SESSION_STATE[session_id] = {
        "template_key": matched_key or prev_state.get("template_key"),
        "algorithm_name": alg_name,
        "language": lang,
        "input_data": inp or "2, 7, 11, 15",
        "target": tgt,
    }

    trace_data = None
    if sol_code and sol_code.strip():
        try:
            vis = await ai_service.visualize_code(
                CodeVisualizationRequest(
                    code=sol_code,
                    language=lang,
                    input_data=inp or "2, 7, 11, 15",
                    target=tgt,
                    algorithm_name=alg_name,
                )
            )
            trace_data = vis.model_dump() if hasattr(vis, "model_dump") else vis.dict()
        except Exception:
            trace_data = None

    return {
        "answer": answer,
        "code": sol_code,
        "language": lang,
        "algorithm_name": alg_name,
        "input_data": inp or "2, 7, 11, 15",
        "target": tgt,
        "provider_used": provider_used,
        "trace": trace_data,
    }
