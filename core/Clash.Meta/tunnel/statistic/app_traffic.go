package statistic

import (
	"sync"

	"github.com/metacubex/mihomo/common/atomic"
	C "github.com/metacubex/mihomo/constant"
)

const maxTrafficPackages = 4096

// ResolveApplicationTrafficPackage identifies the Android VPN owner without changing routing metadata.
var ResolveApplicationTrafficPackage func(*C.Metadata) string

type ApplicationTraffic struct {
	PackageName string `json:"packageName"`
	Upload      int64  `json:"upload"`
	Download    int64  `json:"download"`
}

type appTrafficCounter struct {
	upload   atomic.Int64
	download atomic.Int64
}

func (c *appTrafficCounter) addUpload(size int64) {
	if c != nil && size > 0 {
		c.upload.Add(size)
	}
}

func (c *appTrafficCounter) addDownload(size int64) {
	if c != nil && size > 0 {
		c.download.Add(size)
	}
}

type appTrafficCounters struct {
	mu      sync.Mutex
	byName  map[string]*appTrafficCounter
	unknown appTrafficCounter
}

func (a *appTrafficCounters) counter(name string) *appTrafficCounter {
	if name == "" {
		return &a.unknown
	}
	a.mu.Lock()
	defer a.mu.Unlock()
	if counter := a.byName[name]; counter != nil {
		return counter
	}
	if len(a.byName) >= maxTrafficPackages {
		return &a.unknown
	}
	if a.byName == nil {
		a.byName = make(map[string]*appTrafficCounter)
	}
	counter := new(appTrafficCounter)
	a.byName[name] = counter
	return counter
}

func (m *Manager) appTrafficFor(metadata *C.Metadata, counted, direct bool) *appTrafficCounter {
	resolve := ResolveApplicationTrafficPackage
	if resolve == nil || metadata.Type != C.TUN || !counted || direct {
		return nil
	}
	return m.appTraffic.counter(resolve(metadata))
}

func (m *Manager) ApplicationTraffic() []ApplicationTraffic {
	a := &m.appTraffic
	a.mu.Lock()
	defer a.mu.Unlock()
	rows := make([]ApplicationTraffic, 0, len(a.byName)+1)
	add := func(name string, counter *appTrafficCounter) {
		up, down := counter.upload.Load(), counter.download.Load()
		if up > 0 || down > 0 {
			rows = append(rows, ApplicationTraffic{PackageName: name, Upload: up, Download: down})
		}
	}
	for name, counter := range a.byName {
		add(name, counter)
	}
	add("", &a.unknown)
	return rows
}
