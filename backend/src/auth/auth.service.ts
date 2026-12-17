import { Injectable, UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto, RegisterDto } from './dto/auth.dto';
import * as bcrypt from 'bcrypt';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(dto: LoginDto) {
    // البحث عن المستخدم بواسطة البريد الإلكتروني
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    // التحقق من وجود المستخدم وصحة كلمة المرور
    if (!user || !(await bcrypt.compare(dto.password, user.password))) {
      throw new UnauthorizedException('بيانات الاعتماد غير صحيحة');
    }

    // إنشاء توكن JWT
    const token = this.jwtService.sign({
      sub: user.id,
      email: user.email,
    });

    // إعادة بيانات المستخدم مع التوكن
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      token,
    };
  }

  async register(dto: RegisterDto) {
    // التحقق من عدم وجود مستخدم بنفس البريد الإلكتروني
    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (existingUser) {
      throw new ConflictException('البريد الإلكتروني مستخدم بالفعل');
    }

    // تشفير كلمة المرور
    const hashedPassword = await bcrypt.hash(dto.password, 10);

    // إنشاء المستخدم الجديد
    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        name: dto.name,
        password: hashedPassword,
      },
    });

    // إنشاء توكن JWT
    const token = this.jwtService.sign({
      sub: user.id,
      email: user.email,
    });

    // إعادة بيانات المستخدم مع التوكن
    return {
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      token,
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });

    if (!user) {
      throw new UnauthorizedException('المستخدم غير موجود');
    }

    // استبعاد كلمة المرور من البيانات المعادة
    const { password, ...result } = user;
    return result;
  }
}

