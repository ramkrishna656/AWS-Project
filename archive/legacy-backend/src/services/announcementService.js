const Announcement = require('../models/Announcement');

class AnnouncementService {
  async getAllAnnouncements(query = {}) {
    const {
      search,
      category,
      page = 1,
      limit = 50,
      sortBy = 'publishedAt',
      sortOrder = 'desc',
    } = query;

    const filter = {};

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { title: regex },
        { content: regex },
        { category: regex },
      ];
    }

    if (category && category.trim()) {
      filter.category = category.trim();
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 50;
    const skip = (pageNum - 1) * limitNum;
    const sort = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

    const [announcements, total] = await Promise.all([
      Announcement.find(filter).sort(sort).skip(skip).limit(limitNum),
      Announcement.countDocuments(filter),
    ]);

    return {
      data: announcements.map((a) => a.toJSON()),
      meta: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum) || 1,
      },
    };
  }

  async getAnnouncementById(id) {
    const announcement = await Announcement.findById(id);
    if (!announcement) {
      const error = new Error(`Announcement not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    return announcement.toJSON();
  }

  async createAnnouncement(data, user) {
    const payload = {
      title: data.title.trim(),
      content: data.content.trim(),
      category: data.category ? data.category.trim() : 'General',
      author: data.author || (user ? user.name : 'Campus Administration'),
      publishedAt: data.publishedAt || data.date || new Date(),
    };

    const announcement = await Announcement.create(payload);
    return announcement.toJSON();
  }

  async updateAnnouncement(id, data) {
    const updates = {};
    if (data.title) updates.title = data.title.trim();
    if (data.content) updates.content = data.content.trim();
    if (data.category) updates.category = data.category.trim();
    if (data.author) updates.author = data.author.trim();
    if (data.date || data.publishedAt) updates.publishedAt = data.publishedAt || data.date;

    const announcement = await Announcement.findByIdAndUpdate(id, updates, {
      new: true,
      runValidators: true,
    });

    if (!announcement) {
      const error = new Error(`Announcement not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }

    return announcement.toJSON();
  }

  async deleteAnnouncement(id) {
    const announcement = await Announcement.findByIdAndDelete(id);
    if (!announcement) {
      const error = new Error(`Announcement not found with ID: ${id}`);
      error.statusCode = 404;
      throw error;
    }
    return { id, message: 'Announcement deleted successfully' };
  }
}

module.exports = new AnnouncementService();
