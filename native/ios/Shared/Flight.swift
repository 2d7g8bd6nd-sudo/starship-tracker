import Foundation
import ActivityKit
import SwiftUI

struct Launch: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        let target: Date
    }
    let flight: Int
}

struct Counter: View {
    let target: Date
    var body: some View {
        Text(timerInterval: min(Date.now,target)...target, countsDown: true)
            .monospacedDigit().foregroundStyle(.mint)
    }
}
